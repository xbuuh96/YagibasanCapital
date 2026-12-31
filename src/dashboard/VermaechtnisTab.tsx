import React, { useMemo, useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { ZoneHeader } from './ZoneHeading';
import type { PortfolioLatentTaxSummary } from './portfolio/portfolioLedger';
import type { DashboardTabId } from './dashboardConfig';
import {
  SURFACE_TOOL,
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { GenerationsLeverCard } from './GenerationsLeverCard';
import type {
  LegacyConfig,
  LegacyJuniorReturnMode,
  LegacyRelation,
} from './GenerationsLeverCard';
import {
  EmergencyFolderCard,
  DEFAULT_EMERGENCY_FOLDER,
  migrateEmergencyFolder,
} from './EmergencyFolderCard';
import type {
  EmergencyFolderEntry,
  EmergencyFolderStatus,
} from './EmergencyFolderCard';
import {
  InheritanceTaxCard,
  DEFAULT_ERB_RECIPIENTS,
  ERB_RELATIONS,
  computeInheritanceTaxSummary,
  getErbRelationMeta,
} from './InheritanceTaxCard';
import type {
  ErbCyclesCount,
  ErbRecipientItem,
  ErbRelationId,
  ErbTransferMode,
} from './InheritanceTaxCard';
import { SuccessionTreeCard } from './SuccessionTreeCard';
import {
  MobileCollapsibleCheckCard,
  MobileCollapsibleSection,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const VERMAECHTNIS_MOBILE_ZONES = [
  { id: 'vermaechtnis-zone-1', num: '01', label: '3-Generationen' },
  { id: 'notfall-ordner-card', num: '02', label: 'Notfall-Ordner' },
  { id: 'schenkung-orientierung', num: '03', label: 'Erben & Schenken' },
] as const;
import type {
  ErbChildrenCount,
  ErbEstateSource,
  ErbFamilyStatus,
  ErbParentsCount,
} from './SuccessionTreeCard';

export type {
  EmergencyFolderEntry,
  EmergencyFolderStatus,
  LegacyConfig,
  LegacyJuniorReturnMode,
  LegacyRelation,
  ErbTransferMode,
  ErbRelationId,
  ErbCyclesCount,
  ErbRecipientItem,
  ErbFamilyStatus,
  ErbChildrenCount,
  ErbParentsCount,
  ErbEstateSource,
};
export {
  DEFAULT_EMERGENCY_FOLDER,
  migrateEmergencyFolder,
  DEFAULT_ERB_RECIPIENTS,
};

const VALID_ERB_RELATIONS = new Set<string>(ERB_RELATIONS.map((r) => r.id));

export const sanitizeErbRecipients = (raw: unknown): ErbRecipientItem[] => {
  if (!Array.isArray(raw)) {
    return DEFAULT_ERB_RECIPIENTS.map((item) => ({ ...item }));
  }
  const cleaned = raw
    .filter(
      (it): it is Partial<ErbRecipientItem> =>
        Boolean(it) && typeof it === 'object'
    )
    .slice(0, 4)
    .map((it, idx) => ({
      id:
        typeof it.id === 'string' && it.id.length > 0
          ? it.id
          : `rec-mig-${idx + 1}`,
      label:
        typeof it.label === 'string' && it.label.trim().length > 0
          ? it.label
          : `Empfänger ${idx + 1}`,
      relation: (typeof it.relation === 'string' &&
      VALID_ERB_RELATIONS.has(it.relation)
        ? it.relation
        : 'child') as ErbRelationId,
      amount:
        typeof it.amount === 'number' && Number.isFinite(it.amount)
          ? Math.max(0, Math.min(50_000_000, Math.round(it.amount)))
          : 250_000,
      bothParents: Boolean(it.bothParents),
    }));

  return cleaned.length > 0
    ? cleaned
    : DEFAULT_ERB_RECIPIENTS.map((item) => ({ ...item }));
};

export interface LegacyExtraState {
  legacySyncFundament: boolean;
  legacyDrawdownPct: number;
  legacyModelErbSt: boolean;
  legacyJuniorMonthly: number;
  legacyJuniorReturnMode: LegacyJuniorReturnMode;
  legacyOwnerName: string;
  legacyEmergencyDate: string;
  legacyFamilyLetterWhy: string;
  legacyFamilyLetterWishes: string;
  legacyFamilyLetterTrustedHelp: string;
  legacyPrintIncludeLetter: boolean;
  erbTransferMode: ErbTransferMode;
  erbRelation: ErbRelationId;
  erbBothParents: boolean;
  erbCustomAllowance: number;
  erbTransferAmount: number;
  erbCyclesCount: ErbCyclesCount;
  erbRecipients: ErbRecipientItem[];
  erbFamilyStatus: ErbFamilyStatus;
  erbChildrenCount: ErbChildrenCount;
  erbHasParents: boolean;
  erbParentsCount: ErbParentsCount;
  erbHasSiblings: boolean;
  erbAssetGainSharePct: number;
  erbEstateSource: ErbEstateSource;
  erbCustomEstateEuro: number;
}

export interface VermaechtnisTabProps {
  legacyConfig: LegacyConfig;
  onChangeLegacyConfig: (next: LegacyConfig) => void;
  emergencyFolder: EmergencyFolderEntry[];
  onChangeEmergencyFolder: (next: EmergencyFolderEntry[]) => void;
  extraState: LegacyExtraState;
  onPatchExtraState: (patch: Partial<LegacyExtraState>) => void;
  fundamentName: string;
  fundamentAge?: number;
  fundamentTargetAge?: number;
  fundamentStartCapital: number;
  fundamentTotalDebtsEuro?: number;
  fundamentNonMortgageDebtsEuro?: number;
  fundamentImmobilieEuro?: number;
  fundamentMonthlySavings: number;
  fundamentReturnPct: number;
  fundamentLiquidEuro: number;
  fundamentSecuritiesEuro: number;
  fundamentCryptoEuro: number;
  fundamentDebtsEuro: number;
  trackerRealGainSharePct?: number | null;
  trackerLatentTaxSummary?: PortfolioLatentTaxSummary | null;
  onNavigateTab?: (tab: DashboardTabId) => void;
  onJumpToRegeln?: () => void;
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatPercent = (value: number, maxDec = 2, minDec = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)}\u00a0%`;

type CheckTone = 'ok' | 'hint' | 'caution';

interface LegacyCheckItem {
  id: string;
  label: string;
  subLabel?: string;
  value: string;
  tone: CheckTone;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

const scrollToSection = (elementId: string) => {
  scrollToZoneWithOffset(elementId);
};

export const VermaechtnisTab: React.FC<VermaechtnisTabProps> = ({
  legacyConfig,
  onChangeLegacyConfig,
  emergencyFolder,
  onChangeEmergencyFolder,
  extraState,
  onPatchExtraState,
  fundamentName,
  fundamentAge,
  fundamentTargetAge,
  fundamentStartCapital,
  fundamentTotalDebtsEuro = 0,
  fundamentNonMortgageDebtsEuro = 0,
  fundamentImmobilieEuro = 0,
  fundamentMonthlySavings,
  fundamentReturnPct,
  fundamentLiquidEuro,
  fundamentSecuritiesEuro,
  fundamentCryptoEuro,
  fundamentDebtsEuro,
  trackerRealGainSharePct = null,
  trackerLatentTaxSummary = null,
  onNavigateTab,
  onJumpToRegeln,
}) => {
  const [openCheckId, setOpenCheckId] = useState<string | null>(null);

  const normalizedFolder = useMemo(
    () => migrateEmergencyFolder(emergencyFolder),
    [emergencyFolder]
  );

  // --- Exakter Stufe-1-Endwert (synchron mit GenerationsLeverCard) für Zone 03A & 03B ---
  const stage1EndNominal = useMemo(() => {
    const s1 = clamp(Math.round(legacyConfig.stage1Years), 20, 40);
    const startCap = extraState.legacySyncFundament
      ? Math.max(0, Math.round(fundamentStartCapital))
      : Math.max(0, Math.round(legacyConfig.startCapital));
    const monthly = extraState.legacySyncFundament
      ? Math.max(0, Math.round(fundamentMonthlySavings))
      : Math.max(0, Math.round(legacyConfig.monthlySavings));
    const ret = extraState.legacySyncFundament
      ? clamp(fundamentReturnPct, 0.5, 12)
      : clamp(legacyConfig.returnPct, 0.5, 12);
    const monthlyGrowth = Math.pow(1 + Math.max(0.5, ret) / 100, 1 / 12) - 1;

    let bal = startCap;
    for (let y = 1; y <= s1; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        bal = bal * (1 + monthlyGrowth) + monthly;
      }
    }
    return Math.round(bal);
  }, [
    legacyConfig.stage1Years,
    legacyConfig.startCapital,
    legacyConfig.monthlySavings,
    legacyConfig.returnPct,
    extraState.legacySyncFundament,
    fundamentStartCapital,
    fundamentMonthlySavings,
    fundamentReturnPct,
  ]);

  const fundamentNetWorth = Math.max(
    0,
    Math.round(fundamentStartCapital - fundamentDebtsEuro)
  );

  // --- Live-Synchronisation aus Zone 03A (§ 16 / § 19 ErbStG inkl. Härteausgleich) ---
  const taxSummary = useMemo(
    () =>
      computeInheritanceTaxSummary({
        transferMode: extraState.erbTransferMode,
        relation: extraState.erbRelation,
        customAllowance: extraState.erbCustomAllowance,
        transferAmount: extraState.erbTransferAmount,
        cyclesCount: extraState.erbCyclesCount,
      }),
    [
      extraState.erbTransferMode,
      extraState.erbRelation,
      extraState.erbCustomAllowance,
      extraState.erbTransferAmount,
      extraState.erbCyclesCount,
    ]
  );

  // --- 5 Live-Ampeln für den Vermächtnis-Check ---
  const checkItems: LegacyCheckItem[] = useMemo(() => {
    // 1. Rendite-Basis
    const activeReturn = extraState.legacySyncFundament
      ? fundamentReturnPct
      : legacyConfig.returnPct;
    const isReturnSynced =
      extraState.legacySyncFundament ||
      Math.abs(activeReturn - fundamentReturnPct) < 0.015;

    const returnCheck: LegacyCheckItem = {
      id: 'check-return',
      label: 'Rendite-Basis',
      tone: isReturnSynced ? 'ok' : 'hint',
      value: extraState.legacySyncFundament
        ? `Synchron mit Fundament (${formatPercent(fundamentReturnPct, 2, 2)})`
        : `Abweichend (${formatPercent(legacyConfig.returnPct, 2, 2)})`,
      detail: extraState.legacySyncFundament
        ? `Der 3-Generationen-Hebel rechnet live mit deinem Fundament (${formatEuro(
            fundamentStartCapital
          )} Startkapital, ${formatEuro(
            fundamentMonthlySavings
          )}/Mt. Sparrate und ${formatPercent(
            fundamentReturnPct,
            2,
            2
          )} gewichteter Gesamt-Rendite).`
        : `Du nutzt aktuell eigene Annahmen (${formatPercent(
            legacyConfig.returnPct,
            2,
            2
          )} statt ${formatPercent(
            fundamentReturnPct,
            2,
            2
          )} im Fundament). Für eine konsistente Gesamtplanung kannst du jederzeit zurücksynchronisieren.`,
      actionLabel: !extraState.legacySyncFundament
        ? 'Mit Fundament synchronisieren'
        : undefined,
      onAction: !extraState.legacySyncFundament
        ? () => onPatchExtraState({ legacySyncFundament: true })
        : undefined,
    };

    // 2. Notfall-Ordner (10 Bereiche)
    const doneCount = normalizedFolder.filter((i) => i.done).length;
    const wipCount = normalizedFolder.filter((i) => i.status === 'wip').length;
    const folderTone: CheckTone =
      doneCount >= 10 ? 'ok' : doneCount >= 5 ? 'hint' : 'caution';

    const folderCheck: LegacyCheckItem = {
      id: 'check-folder',
      label: 'Notfall-Ordner',
      tone: folderTone,
      value: `${doneCount} / ${normalizedFolder.length} dokumentiert`,
      detail:
        doneCount >= 10
          ? 'Alle 10 Lebensbereiche sind vollständig dokumentiert. Drucke das aktuelle A4-Deckblatt aus und prüfe es einmal jährlich.'
          : `Aktuell sind ${doneCount} von ${normalizedFolder.length} Bereichen als erledigt markiert${
              wipCount > 0 ? ` (${wipCount} in Arbeit)` : ''
            }. Schon 20 ruhige Minuten ersparen Angehörigen im Ernstfall wochenlanges Suchen.`,
      actionLabel: 'Zone 02 · Notfall-Ordner →',
      onAction: () => scrollToSection('notfall-ordner-card'),
    };

    // 3. Vollmacht & Testament (ef-poa & ef-will)
    const poaEntry = normalizedFolder.find((i) => i.id === 'ef-poa');
    const willEntry = normalizedFolder.find((i) => i.id === 'ef-will');
    const poaDone = Boolean(poaEntry?.done);
    const willDone = Boolean(willEntry?.done);
    const poaWillTone: CheckTone =
      poaDone && willDone ? 'ok' : poaDone || willDone ? 'hint' : 'caution';
    const poaWillValue =
      poaDone && willDone
        ? 'Beide erledigt ✓'
        : poaDone
          ? 'Testament noch offen!'
          : willDone
            ? 'Vollmacht noch offen!'
            : 'Noch offen!';

    const poaWillCheck: LegacyCheckItem = {
      id: 'check-poa-will',
      label: 'Vollmacht & Testament',
      tone: poaWillTone,
      value: poaWillValue,
      detail:
        poaDone && willDone
          ? 'Sowohl Vorsorgevollmacht/Patientenverfügung (für Krankheit oder Unfall zu Lebzeiten) als auch deine Nachlass-Regelung sind im Ordner dokumentiert.'
          : 'Ohne Vorsorgevollmacht darf in Deutschland selbst der Ehepartner nicht über Bankkonten oder Verträge entscheiden; ohne Testament greift starr die gesetzliche Erbfolge.',
      actionLabel: 'Zone 02 · Notfall-Ordner →',
      onAction: () => scrollToSection('notfall-ordner-card'),
    };

    // 4. Krypto- / Depot-Zugang
    const hasDepot = fundamentSecuritiesEuro > 0;
    const hasCrypto = fundamentCryptoEuro > 0;
    const brokerDone = Boolean(
      normalizedFolder.find((i) => i.id === 'ef-broker')?.done
    );
    const cryptoDone = Boolean(
      normalizedFolder.find((i) => i.id === 'ef-crypto')?.done
    );

    let assetTone: CheckTone = 'ok';
    let assetValue = 'Zugangs-Ort erledigt ✓';

    if (!hasDepot && !hasCrypto) {
      assetTone = 'ok';
      assetValue = 'Keine Bestände / bereit';
    } else if ((!hasDepot || brokerDone) && (!hasCrypto || cryptoDone)) {
      assetTone = 'ok';
      assetValue = 'Zugangs-Ort erledigt ✓';
    } else if (hasCrypto && !cryptoDone && hasDepot && !brokerDone) {
      assetTone = 'caution';
      assetValue = 'Depot- & Krypto-Ort offen!';
    } else if (hasCrypto && !cryptoDone) {
      assetTone = 'caution';
      assetValue = 'Krypto-Ort noch offen!';
    } else {
      assetTone = 'hint';
      assetValue = 'Depot-Ort noch offen';
    }

    const assetCheck: LegacyCheckItem = {
      id: 'check-assets',
      label: 'Krypto- / Depot-Zugang',
      tone: assetTone,
      value: assetValue,
      detail: `Im Fundament liegen ${formatEuro(
        fundamentSecuritiesEuro
      )} in ETFs/Aktien und ${formatEuro(
        fundamentCryptoEuro
      )} in Krypto. Dokumentiere im Ordner unbedingt den Aufbewahrungsort der Zugangs-Anleitung (niemals Seed oder PIN selbst!).`,
      actionLabel: 'Zone 02 · Zugangs-Orte →',
      onAction: () => scrollToSection('notfall-ordner-card'),
    };

    // 5. ErbSt-Orientierung (Live synchronisiert mit InheritanceTaxCard — Einzelempfänger-Rechner)
    const relMeta = getErbRelationMeta(extraState.erbRelation);
    const singleTax = taxSummary.single.finalTax;
    const effectiveCycles = taxSummary.effectiveCycles;
    const cyclesTax = taxSummary.cyclesTotalTax;
    const savings10y = taxSummary.savings10y;

    let erbstTone: CheckTone = 'ok';
    let erbstValue = '0\u00a0€ Steuer (im Freibetrag)';

    if (singleTax > 0 && effectiveCycles > 1 && cyclesTax === 0) {
      erbstTone = 'hint';
      erbstValue = `${formatEuro(singleTax).replace(/ /g, '\u00a0')} ErbSt · mit ${effectiveCycles}×\u00a00\u00a0€`;
    } else if (singleTax > 0 && effectiveCycles > 1 && savings10y > 0) {
      erbstTone = 'hint';
      erbstValue = `${formatEuro(singleTax).replace(/ /g, '\u00a0')} ErbSt (\u2212${formatEuro(savings10y).replace(/ /g, '\u00a0')} über ${effectiveCycles}×)`;
    } else if (singleTax > 0) {
      erbstTone = singleTax >= 50_000 ? 'caution' : 'hint';
      erbstValue = `${formatEuro(singleTax).replace(/ /g, '\u00a0')} ErbSt (Kl.\u00a0${taxSummary.taxClass})`;
    }

    const haerteNote = taxSummary.single.haerteActive
      ? ` (§ 19 Abs. 3 Härteausgleich spart ${formatEuro(
          taxSummary.single.haerteSaved
        )})`
      : '';

    const erbstCheck: LegacyCheckItem = {
      id: 'check-erbst',
      label: 'ErbSt-Orientierung',
      subLabel: '(Einzelempfänger)',
      tone: erbstTone,
      value: erbstValue,
      detail:
        singleTax <= 0
          ? `Übertrag von ${formatEuro(
              extraState.erbTransferAmount
            )} an „${relMeta.shortLabel}“ liegt im Einzelempfänger-Rechner vollständig im Freibetrag von ${formatEuro(
              extraState.erbCustomAllowance
            )} (Steuerklasse ${taxSummary.taxClass}).`
          : extraState.erbTransferMode === 'inherit'
            ? `Erbfall (Einzelempfänger-Rechner) über ${formatEuro(
                extraState.erbTransferAmount
              )} an „${relMeta.shortLabel}“ (Kl. ${
                taxSummary.taxClass
              }): ${formatEuro(
                singleTax
              )} ErbSt${haerteNote}. 10-Jahres-Zyklen greifen nur bei rechtzeitigen Schenkungen zu Lebzeiten.`
            : `Einmalige Schenkung (Einzelempfänger-Rechner) über ${formatEuro(
                extraState.erbTransferAmount
              )} an „${relMeta.shortLabel}“ (Kl. ${
                taxSummary.taxClass
              }): ${formatEuro(singleTax)} ErbSt${haerteNote}. Über ${effectiveCycles}× 10-Jahres-Staffelung: ${formatEuro(
                cyclesTax
              )} (Ersparnis ${formatEuro(savings10y)}).`,
      actionLabel: 'Zone 03 · ErbSt-Rechner →',
      onAction: () => scrollToSection('schenkung-orientierung'),
    };

    return [returnCheck, folderCheck, poaWillCheck, assetCheck, erbstCheck];
  }, [
    extraState.legacySyncFundament,
    extraState.erbTransferMode,
    extraState.erbRelation,
    extraState.erbTransferAmount,
    extraState.erbCustomAllowance,
    fundamentReturnPct,
    fundamentStartCapital,
    fundamentMonthlySavings,
    fundamentSecuritiesEuro,
    fundamentCryptoEuro,
    legacyConfig.returnPct,
    normalizedFolder,
    taxSummary,
    onPatchExtraState,
  ]);

  const okCheckCount = checkItems.filter((c) => c.tone === 'ok').length;
  const restCheckCount = checkItems.length - okCheckCount;
  const vermaechtnisCheckStatus = getCheckStatusMeta(okCheckCount, checkItems.length);

  const getToneTokens = (tone: CheckTone) => {
    if (tone === 'ok') return STATUS_POSITIVE;
    if (tone === 'caution') return STATUS_CAUTION;
    return STATUS_HINT;
  };

  return (
    <MobileZoneProvider tabKey="vermaechtnis" zones={VERMAECHTNIS_MOBILE_ZONES}>
    <div className="space-y-7">
      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Vermächtnis"
        zones={VERMAECHTNIS_MOBILE_ZONES}
      />

      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          12 · Vermächtnis &amp; Werte
        </h2>
      </div>

      {/* Vermächtnis-Check (SURFACE_TOOL, 2px Kupfer-Kopflinie, 5 Live-Ampeln, Akkordeon mit openCheckId) */}
      <MobileCollapsibleCheckCard
        title="Vermächtnis-Check"
        passedCount={okCheckCount}
        totalCount={checkItems.length}
        className="wb-no-print"
      >
      <div className={`wb-card wb-no-print ${SURFACE_TOOL} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Vermächtnis-Check
              </h3>
              <p className="text-[11px] text-[#efe7dd]/65">
                Klicke auf einen Prüfpunkt für Details und direkte Sprung-Ziele.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${vermaechtnisCheckStatus.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${vermaechtnisCheckStatus.dotClass}`} />
              <span>{vermaechtnisCheckStatus.label}</span>
            </span>
            {restCheckCount > 0 && (
              <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                {restCheckCount}{'\u00a0'}{restCheckCount === 1 ? 'Hinweis' : 'Hinweise'}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 items-start">
          {checkItems.map((item) => {
            const tokens = getToneTokens(item.tone);
            const isOpen = openCheckId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition ${
                  isOpen
                    ? `${tokens.border} bg-[#131110]`
                    : 'border-white/10 bg-[#111010]/90 hover:border-[#e0937a]/35'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenCheckId((prev) => (prev === item.id ? null : item.id))
                  }
                  className="flex min-h-[84px] xl:min-h-[116px] w-full flex-col justify-between gap-1.5 p-3 text-left cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="flex flex-col gap-0.5 min-w-0">
                      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#efe7dd]/75">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${tokens.dot}`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.subLabel && (
                        <span className="pl-4 text-[10px] font-medium text-[#efe7dd]/50">
                          {item.subLabel}
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform ${
                        isOpen ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </div>
                  <p className={`yc-privacy-masked text-xs font-bold leading-snug tabular-nums ${tokens.text}`}>
                    {item.value}
                  </p>
                </button>

                {isOpen && (
                  <div className="yc-privacy-masked border-t border-white/[0.08] px-3 pb-3 pt-2.5 space-y-2 text-[11.5px] leading-relaxed text-[#efe7dd]/80">
                    <p>{item.detail}</p>
                    {item.actionLabel && item.onAction && (
                      <button
                        type="button"
                        onClick={item.onAction}
                        className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
                      >
                        <span>{item.actionLabel}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </MobileCollapsibleCheckCard>

      <MobileZonePanel zoneId="vermaechtnis-zone-1" className="space-y-3">
      {/* ======================== ZONE 01 · DER 3-GENERATIONEN-HEBEL ======================== */}
      <div id="vermaechtnis-zone-1" className="scroll-mt-28 space-y-3">
        <ZoneHeader num="01" title="Der 3-Generationen-Hebel" className="pt-1" />

        <GenerationsLeverCard
          legacyConfig={legacyConfig}
          onChangeLegacyConfig={onChangeLegacyConfig}
          syncFundament={extraState.legacySyncFundament}
          onChangeSyncFundament={(next) =>
            onPatchExtraState({ legacySyncFundament: next })
          }
          drawdownPct={extraState.legacyDrawdownPct}
          onChangeDrawdownPct={(next) =>
            onPatchExtraState({ legacyDrawdownPct: next })
          }
          modelErbSt={extraState.legacyModelErbSt}
          onChangeModelErbSt={(next) =>
            onPatchExtraState({ legacyModelErbSt: next })
          }
          juniorMonthly={extraState.legacyJuniorMonthly}
          onChangeJuniorMonthly={(next) =>
            onPatchExtraState({ legacyJuniorMonthly: next })
          }
          juniorReturnMode={extraState.legacyJuniorReturnMode}
          onChangeJuniorReturnMode={(next) =>
            onPatchExtraState({ legacyJuniorReturnMode: next })
          }
          fundamentStartCapital={fundamentStartCapital}
          fundamentTotalDebtsEuro={fundamentTotalDebtsEuro}
          fundamentNonMortgageDebtsEuro={fundamentNonMortgageDebtsEuro}
          fundamentImmobilieEuro={fundamentImmobilieEuro}
          fundamentMonthlySavings={fundamentMonthlySavings}
          fundamentReturnPct={fundamentReturnPct}
          fundamentAge={fundamentAge}
          fundamentTargetAge={fundamentTargetAge}
          onJumpToSchenkung={() => scrollToSection('schenkung-orientierung')}
        />
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="notfall-ordner-card" className="space-y-3">
      {/* ======================== ZONE 02 · NOTFALL-ORDNER ======================== */}
      <MobileCollapsibleSection
        eyebrow="02 · NOTFALL-ORDNER"
        title="10-Punkte-Notfall-Ordner"
        summary={`${normalizedFolder.filter((e) => e.done).length}/${normalizedFolder.length} erledigt · A4-Druck`}
        defaultOpenMobile
      >
      <div className="space-y-3">
        <ZoneHeader num="02" title="Notfall-Ordner" className="hidden md:flex print:flex pt-1" />

        <EmergencyFolderCard
          entries={normalizedFolder}
          onChangeEntries={onChangeEmergencyFolder}
          ownerName={extraState.legacyOwnerName}
          onChangeOwnerName={(next) =>
            onPatchExtraState({ legacyOwnerName: next })
          }
          emergencyDate={extraState.legacyEmergencyDate}
          onChangeEmergencyDate={(next) =>
            onPatchExtraState({ legacyEmergencyDate: next })
          }
          familyLetterWhy={extraState.legacyFamilyLetterWhy}
          familyLetterWishes={extraState.legacyFamilyLetterWishes}
          familyLetterTrustedHelp={extraState.legacyFamilyLetterTrustedHelp}
          printIncludeLetter={extraState.legacyPrintIncludeLetter}
          onPatchLetter={onPatchExtraState}
          fundamentName={fundamentName}
          fundamentLiquidEuro={fundamentLiquidEuro}
          fundamentSecuritiesEuro={fundamentSecuritiesEuro}
          fundamentCryptoEuro={fundamentCryptoEuro}
          fundamentDebtsEuro={fundamentDebtsEuro}
        />
      </div>
      </MobileCollapsibleSection>
      </MobileZonePanel>

      <MobileZonePanel zoneId="schenkung-orientierung" className="space-y-6">
      {/* ======================== ZONE 03 · ERBEN, SCHENKEN & GESETZLICHE ERBFOLGE ======================== */}
      <div id="schenkung-orientierung" className="scroll-mt-24 space-y-4">
        <ZoneHeader num="03" title="Erben, Schenken & Gesetzliche Erbfolge" className="pt-1" />

        {/* Zone 03A · Erbschaft- & Schenkungsteuer-Rechner (§ 16 / § 19 ErbStG) */}
        <MobileCollapsibleSection
          id="schenkung-erbstg-mobile"
          eyebrow="03A · § 16 & § 19 ErbStG"
          title="Erbschaft- & Schenkungsteuer-Rechner"
          summary="Freibeträge & Steuerklassen"
          defaultOpenMobile
        >
          <InheritanceTaxCard
            transferMode={extraState.erbTransferMode}
            relation={extraState.erbRelation}
            bothParents={extraState.erbBothParents}
            customAllowance={extraState.erbCustomAllowance}
            transferAmount={extraState.erbTransferAmount}
            cyclesCount={extraState.erbCyclesCount}
            recipients={extraState.erbRecipients}
            assetGainSharePct={extraState.erbAssetGainSharePct}
            stage1EndNominal={stage1EndNominal}
            trackerRealGainSharePct={trackerRealGainSharePct}
            trackerLatentTaxSummary={trackerLatentTaxSummary}
            onPatch={onPatchExtraState}
            onNavigateTab={onNavigateTab}
          />
        </MobileCollapsibleSection>

        {/* Zone 03B · Gesetzliche Erbfolge ohne Testament (§§ 1924 ff. BGB) + Abschluss-Band */}
        <MobileCollapsibleSection
          id="schenkung-erbfolge-mobile"
          eyebrow="03B · §§ 1924 ff. BGB"
          title="Gesetzliche Erbfolge ohne Testament"
          summary="Erbquoten & Pflichtteil"
          defaultOpenMobile
        >
          <SuccessionTreeCard
            familyStatus={extraState.erbFamilyStatus}
            childrenCount={extraState.erbChildrenCount}
            hasParents={extraState.erbHasParents}
            parentsCount={extraState.erbParentsCount}
            hasSiblings={extraState.erbHasSiblings}
            estateSource={extraState.erbEstateSource}
            customEstateEuro={extraState.erbCustomEstateEuro}
            fundamentNetWorth={fundamentNetWorth}
            stage1EndNominal={stage1EndNominal}
            onPatch={onPatchExtraState}
            onNavigateTab={onNavigateTab}
            onJumpToRegeln={onJumpToRegeln}
          />
        </MobileCollapsibleSection>
      </div>
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Vermächtnis" />
    </div>
    </MobileZoneProvider>
  );
};

export default VermaechtnisTab;
