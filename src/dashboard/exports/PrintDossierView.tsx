import React from 'react';
import { createPortal } from 'react-dom';
import type { IpsPillarItem } from '../IpsSummaryCard';
import {
  ALLOC_COLORS,
  BRAND_COLORS,
  FONT_SANS_STACK,
  FONT_SERIF_STACK,
  PDF_WATERMARK_COVER_URL,
  PublicBrandLogo,
} from './brandAssets';
import {
  CapitalDonutSvg,
  CrashRecoveryCurveSvg,
  GenerationsCurveSvg,
  ImmoComparisonCurveSvg,
  MonteCarloFanSvg,
  PillarHexagonSvg,
} from './DossierCharts';
import {
  fmtPrintDate,
  fmtPrintEuro,
  fmtPrintEuroPerMonth,
  fmtPrintPct,
  fmtPrintSignedEuro,
  formatBundeslandClean,
  formatFamilyAndRegime,
  sanitizeMaxCryptoPct,
} from './exportHelpers';
import { PrintFooter } from './PrintFooter';

export interface DossierWealthRow {
  id: string;
  name: string;
  groupLabel: string;
  amountEuro: number;
  sharePct: number;
  expectedReturnPct: number;
  isSynced: boolean;
}

export interface DossierPositionRow {
  id: string;
  name: string;
  ticker: string;
  accountName: string;
  distLabel: string;
  costEuro: number | null;
  valueEuro: number;
  gainEuro: number | null;
  gainPct: number | null;
}

export interface DossierXRayHolding {
  ticker: string;
  name: string;
  weightPct: number;
  euro: number;
}

export interface DossierLifeEventRow {
  id: string;
  title: string;
  ageLabel: string;
  impactLabel: string;
}

export interface PrintDossierData {
  /** True im Vorschau-Modus: druckt ausschließlich offene Bereiche ohne gesperrte Mentoring-Inhalte. */
  isPreviewMode?: boolean;
  // Deckblatt & Profil
  ownerName: string;
  updatedAtIso: string;
  age: number;
  targetAge: number;
  horizonYears: number;
  maritalLabel: string;
  gueterstandLabel: string;
  childrenCount: number;
  churchTaxPct: number;
  bundeslandLabel: string;
  savingsDynamicPct: number;
  inflationPct: number;
  pensionAge: number;
  pensionNetTodayEuro: number;

  // 01 Fundament
  grossAssetsEuro: number;
  debtsEuro: number;
  netWorthEuro: number;
  /** Finanz-Startkapital ohne synchronisierte Immobilien/Konsumschulden (für 07/08/12-Grafiken). */
  financialStartEuro?: number;
  /** Wertpapier-/Sachwert-Kapital ohne Immobilien (für 04 Kosten-Röntgen-Basis). */
  securitiesCapitalEuro?: number;
  targetCapitalEuro: number;
  monthlyNetEuro: number;
  monthlyFixedEuro: number;
  monthlyFreeEuro: number;
  monthlySavingsEuro: number;
  savingsRatePct: number;
  weightedReturnPct: number;
  realReturnPct: number;
  emergencyCurrentEuro: number;
  emergencyTargetEuro: number;
  emergencyMonths: number;
  reserveCurrentEuro: number;
  investedCapitalEuro: number;
  wealthRows: readonly DossierWealthRow[];
  fundamentStrongCount: number;
  fundamentTotalChecks: number;

  // 02 Depot-Tracker
  trackerPositions: readonly DossierPositionRow[];
  trackerTotalValueEuro: number;
  trackerCostBasisEuro: number | null;
  trackerGainEuro: number | null;
  trackerGainPct: number | null;
  trackerWeightedTerPct: number;
  trackerAnnualDividendEuro: number;
  trackerDividendYieldPct: number;
  trackerYocPct: number | null;
  trackerXirrPct: number | null;
  trackerTtwrorPct: number | null;
  trackerTopHoldings: readonly DossierXRayHolding[];
  trackerUsSharePct: number;

  // 03 Einstieg & 04 Kosten-Röntgen
  entryInvestAmountEuro: number;
  entryDurationLabel: string;
  entryCadenceLabel: string;
  entryLumpSumEndEuro: number;
  entryDcaEndEuro: number;
  entryWaitCashEndEuro: number;
  costHorizonYears: number;
  costEtfFeePct: number;
  costBankFeePct: number;
  costEtfEndEuro: number;
  costBankEndEuro: number;
  costFeeDragEuro: number;
  costLostWorkMonths: number;
  subscriptionsMonthlyEuro: number;
  subscriptionsCount: number;
  challenge100GainEuro: number;

  // 05 Lebensplan & 06 Immobilie
  activeLifeEvents: readonly DossierLifeEventRow[];
  lifePlanEndWithEventsEuro: number;
  lifePlanDeltaEuro: number;
  activeGoalsCount: number;
  activeGoalsTargetSumEuro: number;
  activeGoalsSavedSumEuro: number;
  immoHorizonYears: number;
  immoPurchasePriceEuro: number;
  immoEquityEuro: number;
  immoClosingCostsEuro: number;
  immoLoanEuro: number;
  immoInterestRatePct: number;
  immoRepaymentPct: number;
  immoFixedYears: number;
  immoMonthlyRateY1Euro: number;
  immoFollowupRateEuro: number;
  immoMonthlyRentEuro: number;
  immoBreakEvenRentEuro: number;
  immoBuyEndNetEuro: number;
  immoRentEndNetEuro: number;
  immoWinnerSummary: string;

  // 07 Projektion & 08 Stresstest
  projHorizonYears: number;
  projBaseReturnPct: number;
  projContribTotalEuro: number;
  projLowEndEuro: number;
  projPlanEndEuro: number;
  projHighEndEuro: number;
  projTargetHitYear: number | null;
  projRequiredReturnPct?: number | null;
  projRequiredAlreadyFunded?: boolean;
  projCoastFireTodayEuro: number;
  mcP10Euro: number;
  mcP50Euro: number;
  mcP90Euro: number;
  mcSuccessProbPct: number;
  stressMarketDropPct: number;
  stressDepotDropPct: number;
  stressLossTodayEuro: number;
  stressLossAtTargetEuro: number;
  stressTroughEuro: number;
  stressRecoveryWithSavingsLabel: string;
  stressRecoveryNoSavingsLabel: string;
  stressJobLossMonths: number;
  stressJobLossCovered: boolean;

  // 09 Stellschrauben & 10 Entnahme & Rente
  leverPlus150SaveDeltaEuro: number;
  leverPlus3YearsDeltaEuro: number;
  leverPlus1PctReturnDeltaEuro: number;
  customAllocSummary: string;
  customPlanEndEuro: number;
  fireSwrPct: number;
  fireSpendingTodayEuro: number;
  fireExitAge: number;
  coastFireTargetEuro: number;
  baristaFireTargetEuro: number;
  fullFireTargetEuro: number;
  pensionGapTodayEuro: number;
  pensionGapAtStartNominalEuro: number;
  pensionRequiredPreserveEuro: number;
  pensionRequiredDepleteEuro: number;
  bucketCashYears: number;
  bucketReserveYears: number;
  bucketCashEuro: number;
  bucketReserveEuro: number;
  bucketEquityEuro: number;

  // 11 Steuern, FIFO & Vermächtnis
  taxKiStPct: number;
  taxAbgeltungEffEtfPct: number;
  fifoSplitYears: number;
  fifoWithdrawalEuro: number;
  fifoTaxSingleDepotEuro: number;
  fifoTaxSplitDepotEuro: number;
  fifoTaxDeferredEuro: number;
  vorabBasiszinsPct: number;
  vorabAfterTfsEuro: number;
  vorabEstimatedTaxEuro: number;
  fsaAllowanceTotalEuro: number;
  fsaDistributedEuro: number;
  fsaCashInterestHintEuro: number;
  gen1EndEuro: number;
  gen2EndEuro: number;
  gen3EndEuro: number;
  erbTransferModeLabel: string;
  erbPrimaryAllowanceEuro: number;
  erbLegalOrderSummary: string;

  // 12 Regeln & Audit
  maturityScorePct: number;
  pillars: readonly IpsPillarItem[];
  ipsMaxStockPct: number;
  ipsMaxCryptoPct: number;
  ipsRebalanceLabel: string;
  ipsCoolDownHours: number;
  modulesDoneCount: number;
  modulesTotalCount: number;
  emergencyDoneCount: number;
  emergencyTotalCount: number;
  auditDoneCount: number;
  auditTotalCount: number;
  manifestSigned: boolean;
  recentDecisionsSummary: readonly { date: string; title: string }[];
}

const C = BRAND_COLORS;

function classifyWealthMeta(groupLabel: string): {
  role: string;
  order: number;
  color: string;
} {
  const g = (groupLabel || '').toLowerCase();
  if (g.includes('notgroschen')) {
    return { role: 'Sicherheit', order: 1, color: ALLOC_COLORS.notgroschen };
  }
  if (g.includes('reserve')) {
    return { role: 'Liquide Reserve', order: 2, color: ALLOC_COLORS.reserve };
  }
  if (g.includes('etf')) {
    return { role: 'Kern-Wachstum', order: 3, color: ALLOC_COLORS.etfs };
  }
  if (g.includes('aktie')) {
    return { role: 'Einzeltitel', order: 4, color: ALLOC_COLORS.einzelaktien };
  }
  if (g.includes('krypto')) {
    return { role: 'Hochvolatil', order: 5, color: ALLOC_COLORS.krypto };
  }
  if (g.includes('edelmetall') || g.includes('gold')) {
    return { role: 'Sachwert', order: 6, color: ALLOC_COLORS.edelmetalle };
  }
  if (g.includes('immobilie') || g.includes('sachwert')) {
    return { role: 'Sachwert', order: 6, color: '#8c6d53' };
  }
  if (g.includes('verbind') || g.includes('schuld')) {
    return { role: 'Verbindlichkeit', order: 7, color: ALLOC_COLORS.schuld };
  }
  return { role: groupLabel || 'Position', order: 8, color: ALLOC_COLORS.reserve };
}

function resolvePillarColor(score: number): string {
  if (score >= 80) return C.sage;
  if (score >= 50) return ALLOC_COLORS.etfs;
  return C.terracotta;
}

function formatLifeEventImpact(raw: string): string {
  const trimmed = (raw || '').trim();
  if (/^[+\u2212-]?0\s*€\s*\/\s*Mt\.?$/i.test(trimmed)) {
    return 'Pause (0\u00a0€/Mt.)';
  }
  return trimmed;
}

function refineLegalOrderSummary(raw: string): string {
  if (/Eltern\s*bzw\.\s*Geschwister\s*\(2\.\s*Ordnung/i.test(raw)) {
    return '100\u00a0% an Eltern (Geschwister nur, falls ein Elternteil vorverstorben ist · 2.\u00a0Ordnung, §\u00a01925\u00a0BGB); unverheiratete Partner gehen ohne Testament leer aus.';
  }
  return raw;
}

function getSpecificPillarTodo(
  pillar: IpsPillarItem,
  data: PrintDossierData
): string {
  const clamped = Math.round(pillar.score);
  if (clamped >= 100) return 'Vollständig';

  const emergencyGap = Math.max(0, data.emergencyTargetEuro - data.emergencyCurrentEuro);
  if (pillar.id === 'basis') {
    if (emergencyGap > 0) return `Notgroschen +${fmtPrintEuro(emergencyGap)}`;
    return 'Kontentrennung in Tab 01 bestätigen';
  }
  if (pillar.id === 'kosten') {
    const modItem = pillar.breakdown.find((b) => b.id === 'k-m5to8' && b.earned < b.max);
    if (modItem) return 'ETF-Automatik (4 Module)';
    if (data.subscriptionsCount === 0) return 'Abos in Tab 04 prüfen';
    return 'Depot- & Orderkosten prüfen';
  }
  if (pillar.id === 'risiko') {
    const firstOpen = pillar.breakdown.find((b) => b.earned < b.max);
    if (firstOpen?.id === 'r-m13') return 'Crash-Protokoll (Nr.\u00a013) abhaken';
    if (firstOpen?.id === 'r-guardrails') return 'IPS-Obergrenzen abstimmen';
    return 'Crash-Regel in Tab 08 hinterlegen';
  }
  if (pillar.id === 'entnahme') {
    const firstOpen = pillar.breakdown.find((b) => b.earned < b.max);
    if (firstOpen?.id === 'e-swr') return 'Entnahmequote ≤\u00a04,0\u00a0% prüfen';
    if (firstOpen?.id === 'e-m16') return 'Zielalter-Plan (Nr.\u00a016) abhaken';
    return 'Renten-/GKV-Basis in Tab 10 prüfen';
  }
  if (pillar.id === 'steuern') {
    const firstOpen = pillar.breakdown.find((b) => b.earned < b.max);
    if (firstOpen?.id === 's-fsa') return 'Freistellungsauftrag verteilen';
    if (firstOpen?.id === 's-kapcheck') return 'Jahres-Steuercheck (15.\u00a0Dez.)';
    return 'Steuer- & FIFO-Ordnung (Nr.\u00a015)';
  }
  if (pillar.id === 'nachlass') {
    if (data.emergencyDoneCount === 0) return 'Notfall-Ordner starten';
    if (!data.manifestSigned) return 'Manifest in Tab 12 bestätigen';
    if (data.emergencyDoneCount < data.emergencyTotalCount) {
      return `Notfall-Ordner (${data.emergencyDoneCount}/${data.emergencyTotalCount})`;
    }
    return 'Quartals-Audit abschließen';
  }

  const fallback = pillar.breakdown.find((b) => b.earned < b.max);
  return fallback ? fallback.label : 'Details in Tab 12 prüfen';
}

/* ---------- Wiederkehrende Editorial-Bausteine ---------- */

const InnerPageBanner: React.FC<{
  chapterLabel: string;
  dateDE: string;
}> = ({ chapterLabel, dateDE }) => (
  <header
    style={{
      height: '16.5mm',
      backgroundColor: C.espressoBanner,
      borderBottom: `1pt solid ${C.copperRule}`,
      padding: '0 16mm',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '6mm',
      boxSizing: 'border-box',
      flexShrink: 0,
    }}
  >
    <PublicBrandLogo variant="header" />
    <div style={{ textAlign: 'right', fontFamily: FONT_SANS_STACK, whiteSpace: 'nowrap' }}>
      <span
        style={{
          display: 'block',
          fontSize: '6.5pt',
          fontWeight: 600,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: C.copperOnDark,
        }}
      >
        {chapterLabel}
      </span>
      <span
        className="yc-num"
        style={{
          display: 'block',
          marginTop: '0.6mm',
          fontSize: '5.9pt',
          color: C.mutedOnDark,
          letterSpacing: '0.06em',
        }}
      >
        Stand {dateDE}
      </span>
    </div>
  </header>
);

const ChapterTitle: React.FC<{
  num: string;
  title: string;
  takeaway: string;
}> = ({ num, title, takeaway }) => (
  <div style={{ marginBottom: '5mm', display: 'flex', alignItems: 'baseline', gap: '3.6mm' }}>
    <span
      className="yc-print-serif"
      style={{
        fontFamily: FONT_SERIF_STACK,
        fontSize: num.includes('·') ? '19pt' : '24pt',
        fontWeight: 400,
        lineHeight: 0.95,
        color: C.copperOnLight,
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      {num}
    </span>
    <div style={{ flex: 1 }}>
      <h2
        className="yc-print-serif"
        style={{
          fontFamily: FONT_SERIF_STACK,
          fontSize: '16pt',
          fontWeight: 400,
          lineHeight: 1.16,
          color: C.inkPrimary,
          margin: 0,
        }}
      >
        {title}
      </h2>
      <p
        style={{
          margin: '1.2mm 0 0 0',
          fontFamily: FONT_SANS_STACK,
          fontSize: '7.9pt',
          lineHeight: 1.4,
          color: C.inkSecondary,
        }}
      >
        {takeaway}
      </p>
    </div>
  </div>
);

const SectionLabel: React.FC<{ left: string; right?: string }> = ({ left, right }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: '4mm',
      paddingBottom: '1.3mm',
      borderBottom: `0.7pt solid ${C.espressoBanner}`,
      marginBottom: '2.8mm',
      fontFamily: FONT_SANS_STACK,
    }}
  >
    <span
      style={{
        fontSize: '6.3pt',
        fontWeight: 600,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        color: C.copperOnLight,
        whiteSpace: 'nowrap',
      }}
    >
      {left}
    </span>
    {right && (
      <span
        className="yc-num"
        style={{ fontSize: '6.6pt', color: C.inkSecondary, whiteSpace: 'nowrap' }}
      >
        {right}
      </span>
    )}
  </div>
);

const PremisesLine: React.FC<{ text: string }> = ({ text }) => (
  <p
    className="yc-premises-line"
    style={{
      margin: '0 0 3mm 0',
      fontFamily: FONT_SANS_STACK,
      fontSize: '6.7pt',
      lineHeight: 1.38,
      color: C.inkFooter,
      borderTop: `0.45pt solid ${C.hairlineLight}`,
      paddingTop: '2mm',
      fontVariantNumeric: 'lining-nums tabular-nums',
    }}
  >
    {text}
  </p>
);

const AnalystNote: React.FC<{ text: string }> = ({ text }) => (
  <p
    className="yc-analyst-note"
    style={{
      margin: '0 0 3.2mm 0',
      fontFamily: FONT_SERIF_STACK,
      fontStyle: 'italic',
      fontSize: '8pt',
      lineHeight: 1.42,
      color: '#4f463e',
      borderLeft: `1.5pt solid ${C.copperOnLight}`,
      paddingLeft: '3.2mm',
    }}
  >
    {text}
  </p>
);

interface MetricItem {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}

const MetricStrip: React.FC<{
  items: readonly MetricItem[];
  marginBottom?: string;
  tinted?: boolean;
}> = ({ items, marginBottom = '4.5mm', tinted = true }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
      borderTop: `0.6pt solid ${C.hairline}`,
      borderBottom: `0.6pt solid ${C.hairline}`,
      backgroundColor: tinted ? C.parchmentSoft : 'transparent',
      marginBottom,
      fontFamily: FONT_SANS_STACK,
      fontVariantNumeric: 'lining-nums tabular-nums',
    }}
  >
    {items.map((item, idx) => (
      <div
        key={item.label}
        style={{
          padding: '2.6mm 3mm',
          borderLeft: idx === 0 ? 'none' : `0.5pt solid ${C.hairline}`,
          minWidth: 0,
        }}
      >
        <span
          style={{
            display: 'block',
            fontSize: '5.8pt',
            fontWeight: 600,
            lineHeight: 1.4,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: C.inkSecondary,
            whiteSpace: 'nowrap',
            overflow: 'visible',
          }}
        >
          {item.label}
        </span>
        <strong
          className="yc-num"
          style={{
            display: 'block',
            marginTop: '1mm',
            fontSize: '11pt',
            fontWeight: 600,
            lineHeight: 1.12,
            color: item.color ?? C.inkPrimary,
            whiteSpace: 'nowrap',
          }}
        >
          {item.value}
        </strong>
        {item.sub && (
          <span
            style={{
              display: 'block',
              marginTop: '0.8mm',
              fontSize: '6.5pt',
              lineHeight: 1.28,
              color: C.inkSecondary,
              whiteSpace: 'nowrap',
            }}
          >
            {item.sub}
          </span>
        )}
      </div>
    ))}
  </div>
);

const HorizontalBarRow: React.FC<{
  label: string;
  valueLabel: string;
  ratio: number;
  color: string;
  subLabel?: string;
  barHeightMm?: number;
  marginBottomMm?: number;
}> = ({
  label,
  valueLabel,
  ratio,
  color,
  subLabel,
  barHeightMm = 3.0,
  marginBottomMm = 2.6,
}) => {
  const safeRatio = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const pctWidth = Math.max(safeRatio > 0 ? 1.5 : 0, safeRatio * 100);
  return (
    <div style={{ marginBottom: `${marginBottomMm}mm`, fontFamily: FONT_SANS_STACK }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: '3.5mm',
          marginBottom: '0.9mm',
        }}
      >
        <span style={{ fontSize: '7.6pt', color: C.inkPrimary, fontWeight: 500, minWidth: 0 }}>
          {label}
          {subLabel && (
            <span
              style={{
                color: C.inkSecondary,
                fontWeight: 400,
                marginLeft: '1.8mm',
                fontSize: '6.6pt',
              }}
            >
              {subLabel}
            </span>
          )}
        </span>
        <strong
          className="yc-num"
          style={{ fontSize: '7.7pt', fontWeight: 600, color, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          {valueLabel}
        </strong>
      </div>
      <div
        style={{
          width: '100%',
          height: `${barHeightMm}mm`,
          backgroundColor: '#e8dfd3',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pctWidth}%`,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
};

const SegmentedBarSvg: React.FC<{
  segments: readonly { label: string; value: number; color: string }[];
  height?: number;
}> = ({ segments, height = 14 }) => {
  const positive = segments.filter((s) => s.value > 0);
  const sum = positive.reduce((acc, s) => acc + s.value, 0);
  if (sum <= 0) {
    return (
      <div style={{ height: `${height}px`, backgroundColor: '#e8dfd3', width: '100%' }} />
    );
  }
  let cursor = 0;
  return (
    <svg
      viewBox={`0 0 1000 ${height}`}
      preserveAspectRatio="none"
      style={{ display: 'block', width: '100%', height: `${height}px` }}
      aria-hidden="true"
    >
      {positive.map((seg, idx) => {
        const w = (seg.value / sum) * 1000;
        const x = cursor;
        cursor += w;
        return (
          <rect
            key={`${seg.label}-${idx}`}
            x={x}
            y={0}
            width={Math.max(1.5, w)}
            height={height}
            fill={seg.color}
          />
        );
      })}
    </svg>
  );
};

export const PrintDossierView: React.FC<{ data: PrintDossierData }> = ({ data }) => {
  if (typeof document === 'undefined') return null;

  const cleanOwner = data.ownerName.trim() || 'Mandant';
  const dateDE = fmtPrintDate(data.updatedAtIso);
  const maxCryptoPct = sanitizeMaxCryptoPct(data.ipsMaxCryptoPct);
  const familyClean = formatFamilyAndRegime(data.maritalLabel, data.gueterstandLabel);
  const bundeslandClean = formatBundeslandClean(data.bundeslandLabel);
  const hasDebts = data.debtsEuro > 0;

  // Chunk Depot-Tracker-Positionen (14 pro Seite)
  const POS_PER_PAGE = 14;
  const positionChunks: DossierPositionRow[][] = [];
  if (data.trackerPositions.length === 0) {
    positionChunks.push([]);
  } else {
    for (let i = 0; i < data.trackerPositions.length; i += POS_PER_PAGE) {
      positionChunks.push(data.trackerPositions.slice(i, i + POS_PER_PAGE));
    }
  }

  const isPreview = Boolean(data.isPreviewMode);
  const extraTrackerPages = Math.max(0, positionChunks.length - 1);
  const pFundament = 2;
  const pTrackerStart = 3;
  const pEinstiegKosten = 4 + extraTrackerPages;
  const pLebensplanImmo = 5 + extraTrackerPages;
  const pProjektionStress = 6 + extraTrackerPages;
  const pStellEntnahme = isPreview ? pProjektionStress : 7 + extraTrackerPages;
  const pSteuernVermaechtnis = isPreview ? 7 + extraTrackerPages : 8 + extraTrackerPages;
  const pRegelnFazit = 9 + extraTrackerPages;
  const totalPages = isPreview ? pSteuernVermaechtnis : pRegelnFazit;

  const targetProgressPct =
    data.targetCapitalEuro > 0
      ? Math.min(100, (data.netWorthEuro / data.targetCapitalEuro) * 100)
      : 0;

  // Inhaltsverzeichnis: im Vorschau-Modus ausschließlich offene Bereiche!
  const tocEntries = isPreview
    ? [
        { num: '01', title: 'Basis & Kapitalverteilung', page: pFundament },
        { num: '02', title: 'Depot-Tracker & Analyse', page: pTrackerStart },
        { num: '03', title: 'Einstieg & Tranchen', page: pEinstiegKosten },
        { num: '04', title: 'Kosten-Röntgen & Verträge', page: pEinstiegKosten },
        { num: '06', title: 'Immobilie · Mieten vs. Kaufen', page: pLebensplanImmo },
        { num: '07', title: 'Projektion & Ziel-Rechner', page: pProjektionStress },
        { num: '11', title: 'Vorabpauschale 2026 (Auszug)', page: pSteuernVermaechtnis },
      ]
    : [
        { num: '01', title: 'Basis & Kapitalverteilung', page: pFundament },
        { num: '02', title: 'Depot-Tracker & Analyse', page: pTrackerStart },
        { num: '03', title: 'Einstieg & Tranchen', page: pEinstiegKosten },
        { num: '04', title: 'Kosten-Röntgen & Verträge', page: pEinstiegKosten },
        { num: '05', title: 'Lebensplan & Sparziele', page: pLebensplanImmo },
        { num: '06', title: 'Immobilie · Mieten vs. Kaufen', page: pLebensplanImmo },
        { num: '07', title: 'Projektion & Schwankungsbreite', page: pProjektionStress },
        { num: '08', title: 'Stresstest & Resilienz', page: pProjektionStress },
        { num: '09', title: 'Stellschrauben & Hebel', page: pStellEntnahme },
        { num: '10', title: 'Entnahme, Rente & 3\u00a0Töpfe', page: pStellEntnahme },
        { num: '11', title: 'Steuern, FIFO & Vermächtnis', page: pSteuernVermaechtnis },
        { num: '13', title: 'Regeln, Yagibasan-Score & Umsetzung', page: pRegelnFazit },
      ];

  // Vermögenspositionen (Aktiva vs. Verbindlichkeiten sauber getrennt!)
  const assetRows = [...data.wealthRows]
    .filter((r) => r.amountEuro >= 0 && !r.groupLabel.toLowerCase().includes('verbind'))
    .map((r) => {
      const meta = classifyWealthMeta(r.groupLabel);
      return { ...r, role: meta.role, order: meta.order, color: meta.color };
    })
    .sort((a, b) => a.order - b.order || b.amountEuro - a.amountEuro);

  const debtRows = [...data.wealthRows]
    .filter((r) => r.amountEuro < 0 || r.groupLabel.toLowerCase().includes('verbind'))
    .map((r) => {
      const meta = classifyWealthMeta(r.groupLabel);
      return { ...r, role: meta.role, order: meta.order, color: meta.color };
    });

  // Aggregierte Anlagegruppen für Donut
  const groupTotalsMap = new Map<string, { value: number; order: number; color: string }>();
  assetRows.forEach((r) => {
    if (r.amountEuro <= 0) return;
    const prev = groupTotalsMap.get(r.groupLabel);
    groupTotalsMap.set(r.groupLabel, {
      value: (prev?.value ?? 0) + r.amountEuro,
      order: r.order,
      color: r.color,
    });
  });
  const allocSegments = Array.from(groupTotalsMap.entries())
    .sort((a, b) => a[1].order - b[1].order)
    .map(([label, meta]) => ({ label, value: meta.value, color: meta.color }));

  // Dynamische Rechnungen für Seite 7 (Rentenlücke BEIDE Spalten!)
  const swrDec = Math.max(0.005, data.fireSwrPct / 100);
  const gapToday = Math.max(0, data.pensionGapTodayEuro);
  const gapNom = Math.max(0, data.pensionGapAtStartNominalEuro);
  const yearsToPension = Math.max(0, data.pensionAge - data.age);
  const inflFactorPension =
    gapToday > 0 && gapNom > 0
      ? gapNom / gapToday
      : Math.pow(1 + Math.max(0, data.inflationPct) / 100, yearsToPension);
  const preserveRealEuro =
    data.pensionRequiredPreserveEuro > 0
      ? data.pensionRequiredPreserveEuro
      : Math.round((gapToday * 12) / swrDec);
  const depleteRealEuro = data.pensionRequiredDepleteEuro;
  const preserveNomEuro = Math.round((gapNom * 12) / swrDec);
  const depleteNomEuro = Math.round(depleteRealEuro * inflFactorPension);

  // Dynamisch abgeleitetes Barista-Teilzeit-Netto (Seite 7)
  const baristaImpliedNet = Math.max(
    0,
    Math.round(
      data.fireSpendingTodayEuro - (data.baristaFireTargetEuro * swrDec) / 12
    )
  );
  const yearsToExit = Math.max(0, data.fireExitAge - data.age);
  const realReturnFirePct =
    ((1 + Math.max(0.5, data.weightedReturnPct) / 100) /
      (1 + Math.max(0, data.inflationPct) / 100) -
      1) *
    100;

  // Dynamischer Sparer-Pauschbetrag nach Vorabpauschale (Seite 8)
  const usedByVpEuro = Math.min(
    data.fsaAllowanceTotalEuro,
    Math.max(0, Math.round(data.vorabAfterTfsEuro))
  );
  const fsaFreeAfterVpEuro = Math.max(0, data.fsaAllowanceTotalEuro - usedByVpEuro);

  // Maxima für saubere Einzelbühnen-Balken
  const maxEntryEnd = Math.max(
    1,
    data.entryLumpSumEndEuro,
    data.entryDcaEndEuro,
    data.entryWaitCashEndEuro
  );
  const maxCostEnd = Math.max(1, data.costEtfEndEuro, data.costBankEndEuro);
  const maxLeverDelta = Math.max(
    1,
    data.leverPlus150SaveDeltaEuro,
    data.leverPlus3YearsDeltaEuro,
    data.leverPlus1PctReturnDeltaEuro
  );
  const maxFifoTax = Math.max(
    1,
    data.fifoTaxSingleDepotEuro,
    data.fifoTaxSplitDepotEuro
  );
  const goalSavedPct =
    data.activeGoalsTargetSumEuro > 0
      ? Math.min(100, (data.activeGoalsSavedSumEuro / data.activeGoalsTargetSumEuro) * 100)
      : 0;

  // Top-3-Fokus für Seite 9 (dynamisch aus den größten offenen Säulen!)
  const top3Focus = [...data.pillars]
    .filter((p) => Math.round(p.score) < 100)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((p, idx) => ({
      nr: String(idx + 1).padStart(2, '0'),
      pillarTitle: p.title,
      gapPts: Math.max(0, 100 - Math.round(p.score)),
      action: getSpecificPillarTodo(p, data),
    }));

  const refinedLegalOrder = refineLegalOrderSummary(data.erbLegalOrderSummary);
  const feeDiffPpt = Math.max(0, data.costBankFeePct - data.costEtfFeePct);
  const annualGapEuro = Math.max(0, gapToday * 12);

  return createPortal(
    <div
      id="yc-print-dossier-root"
      aria-label="Strategischer Vermögensplan"
      className="yc-print-portal yc-paper-doc"
    >
      {/* ===================== SEITE 1: DECKBLATT (OBSIDIAN #090808) ===================== */}
      <div className="yc-print-page yc-print-page--espresso-cover">
        {/* Feiner Innen-Haarrahmen */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '11mm',
            border: '0.65pt solid rgba(201, 122, 96, 0.30)',
            pointerEvents: 'none',
          }}
        />

        {/* Echtes optimiertes Original-Wasserzeichen rechts (eigener Clip-Layer → 0px Horizontal-Overflow, Deckkraft in PNG!) */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <img
            src={PDF_WATERMARK_COVER_URL}
            alt=""
            loading="eager"
            decoding="sync"
            crossOrigin="anonymous"
            style={{
              position: 'absolute',
              right: '-18mm',
              top: '46mm',
              width: '98mm',
              height: '153.9mm',
              maxWidth: 'none',
              display: 'block',
              pointerEvents: 'none',
            }}
          />
        </div>

        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '17mm 18mm 13mm 18mm',
            position: 'relative',
            zIndex: 1,
            boxSizing: 'border-box',
          }}
        >
          {/* Kopfzeile: High-Res-PNG-Logo aus /public/ (keine Wortmarken-Doppelung!) */}
          <header
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6mm',
              paddingBottom: '5mm',
              borderBottom: '0.55pt solid rgba(201, 122, 96, 0.28)',
            }}
          >
            <PublicBrandLogo variant="cover" />
            <div
              className="yc-num"
              style={{
                textAlign: 'right',
                fontFamily: FONT_SANS_STACK,
                fontSize: '6.3pt',
                fontWeight: 500,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: C.champagneOnDark,
                whiteSpace: 'nowrap',
              }}
            >
              {`STAND ${dateDE} · VERTRAULICH`}
            </div>
          </header>

          {/* Ikonischer Titelblock */}
          <section style={{ marginTop: '24mm', marginBottom: '15mm', maxWidth: '132mm' }}>
            <div
              style={{
                width: '28mm',
                height: '0.5mm',
                backgroundColor: C.copperOnDark,
                marginBottom: '5.5mm',
              }}
            />
            <p
              style={{
                margin: '0 0 4.5mm 0',
                fontFamily: FONT_SANS_STACK,
                fontSize: '8.5pt',
                fontWeight: 600,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: C.copperOnDark,
              }}
            >
              {isPreview
                ? 'VORSCHAU-AUSGABE · OFFENE BEREICHE'
                : 'YAGIBASAN-SCORE · GESAMTANALYSE'}
            </p>
            <h1
              className="yc-print-serif"
              style={{
                fontFamily: FONT_SERIF_STACK,
                fontSize: '44pt',
                fontWeight: 400,
                lineHeight: 1.05,
                color: C.ivoryText,
                margin: 0,
                letterSpacing: '-0.015em',
              }}
            >
              Strategischer
              <br />
              Vermögensplan
            </h1>
            <p
              style={{
                marginTop: '6.5mm',
                fontFamily: FONT_SANS_STACK,
                fontSize: '9.2pt',
                lineHeight: 1.55,
                color: C.champagneOnDark,
                fontVariantNumeric: 'lining-nums tabular-nums',
              }}
            >
              <strong style={{ color: C.ivoryText, fontWeight: 600 }}>{cleanOwner}</strong>
              {' · '}Alter {data.age} → Zielalter {data.targetAge} ({data.horizonYears}&nbsp;J.)
              {' · '}
              {familyClean}
              {' · '}
              <span style={{ whiteSpace: 'nowrap' }}>{bundeslandClean}</span>
            </p>
            <p
              style={{
                marginTop: '4.5mm',
                fontFamily: FONT_SANS_STACK,
                fontSize: '9.5pt',
                lineHeight: 1.5,
                color: C.champagneOnDark,
                fontWeight: 400,
              }}
            >
              Keine Bilanz von gestern — ein belastbarer Plan für deine nächsten Jahrzehnte.
            </p>
          </section>

          {/* 4-Spalten-Kennzahlenband */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              borderTop: '0.6pt solid rgba(224, 147, 122, 0.34)',
              borderBottom: '0.6pt solid rgba(224, 147, 122, 0.34)',
              marginBottom: '12mm',
              fontFamily: FONT_SANS_STACK,
              fontVariantNumeric: 'lining-nums tabular-nums',
            }}
          >
            {[
              {
                label: hasDebts ? 'NETTOVERMÖGEN' : 'GESAMTVERMÖGEN',
                value: fmtPrintEuro(hasDebts ? data.netWorthEuro : data.grossAssetsEuro),
                sub: hasDebts
                  ? `Brutto ${fmtPrintEuro(data.grossAssetsEuro)}`
                  : `Investiert ${fmtPrintEuro(data.investedCapitalEuro)}`,
                color: C.ivoryText,
              },
              {
                label: 'ZIELKAPITAL',
                value: fmtPrintEuro(data.targetCapitalEuro),
                sub: `${fmtPrintPct(targetProgressPct, 1, 1)} erreicht`,
                color: C.copperOnDark,
              },
              {
                label: 'SPARRATE / MT.',
                value: fmtPrintEuroPerMonth(data.monthlySavingsEuro),
                sub: `Quote ${fmtPrintPct(data.savingsRatePct, 1, 1)}`,
                color: C.ivoryText,
              },
              {
                label: 'MODELL-RENDITE P. A.',
                value: fmtPrintPct(data.weightedReturnPct, 2, 2),
                sub: `Real ca. ${fmtPrintPct(data.realReturnPct, 2, 2)}`,
                color: C.copperOnDark,
              },
            ].map((kpi, idx) => (
              <div
                key={kpi.label}
                style={{
                  padding: '5mm 3.4mm',
                  paddingLeft: idx === 0 ? '0' : '3.8mm',
                  paddingRight: idx === 3 ? '0' : '3.4mm',
                  borderLeft:
                    idx === 0 ? 'none' : '0.55pt solid rgba(224, 147, 122, 0.30)',
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '5.8pt',
                    fontWeight: 600,
                    letterSpacing: '0.14em',
                    color: C.mutedOnDark,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {kpi.label}
                </span>
                <strong
                  className="yc-num"
                  style={{
                    display: 'block',
                    marginTop: '2mm',
                    fontSize: '14.8pt',
                    fontWeight: 600,
                    lineHeight: 1.1,
                    color: kpi.color,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {kpi.value}
                </strong>
                <span
                  style={{
                    display: 'block',
                    marginTop: '1.2mm',
                    fontSize: '6.9pt',
                    color: C.mutedOnDark,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {kpi.sub}
                </span>
              </div>
            ))}
          </section>

          {/* 2-Spalten-Inhaltsverzeichnis mit Yagibasan-Score-Anker */}
          <div style={{ marginTop: 'auto' }}>
            <section
              style={{
                backgroundColor: C.espressoBase,
                borderTop: '0.7pt solid rgba(201, 122, 96, 0.42)',
                borderBottom: '0.55pt solid rgba(201, 122, 96, 0.25)',
                padding: '5.8mm 6.5mm',
                marginBottom: '6mm',
                fontFamily: FONT_SANS_STACK,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: '4mm',
                }}
              >
                <span
                  style={{
                    fontSize: '6.2pt',
                    fontWeight: 600,
                    letterSpacing: '0.2em',
                    textTransform: 'uppercase',
                    color: C.copperOnDark,
                  }}
                >
                  {isPreview
                    ? 'Inhaltsverzeichnis · Vorschau (offene Bereiche)'
                    : 'Inhaltsverzeichnis · Kapitel 01 – 13'}
                </span>
                <span
                  className="yc-num"
                  style={{
                    fontSize: '6.6pt',
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    color: C.champagneOnDark,
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {`YAGIBASAN-SCORE · ${fmtPrintPct(data.maturityScorePct, 0, 0)}`}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  columnGap: '8.5mm',
                  rowGap: '2.5mm',
                  fontVariantNumeric: 'lining-nums tabular-nums',
                }}
              >
                {tocEntries.map((item) => (
                  <div
                    key={item.num}
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '2mm',
                      fontSize: '7.6pt',
                      lineHeight: 1.32,
                      color: C.ivoryText,
                    }}
                  >
                    <span
                      className="yc-num"
                      style={{
                        fontSize: '6.6pt',
                        fontWeight: 600,
                        color: C.copperOnDark,
                        width: '5mm',
                        flexShrink: 0,
                      }}
                    >
                      {item.num}
                    </span>
                    <span style={{ whiteSpace: 'nowrap' }}>{item.title}</span>
                    <span
                      style={{
                        flex: 1,
                        borderBottom: '0.5pt dotted rgba(207, 195, 180, 0.32)',
                        transform: 'translateY(-1px)',
                        minWidth: '3mm',
                      }}
                    />
                    <strong
                      className="yc-num"
                      style={{
                        fontSize: '7.2pt',
                        fontWeight: 600,
                        color: C.champagneOnDark,
                        flexShrink: 0,
                      }}
                    >
                      {item.page}
                    </strong>
                  </div>
                ))}
              </div>
              {isPreview && (
                <p
                  style={{
                    margin: '3.8mm 0 0 0',
                    paddingTop: '2.8mm',
                    borderTop: '0.5pt solid rgba(201, 122, 96, 0.22)',
                    fontSize: '6.8pt',
                    lineHeight: 1.4,
                    color: C.mutedOnDark,
                  }}
                >
                  Die vollständige 13-Bereiche-Auswertung (inkl. Lebensplan, Stresstest,
                  Stellschrauben, Entnahme &amp; Rente, FIFO/§&nbsp;23&nbsp;EStG,
                  Vermächtnis, Checklisten und Notfall-Ordner) ist Teil des
                  Mentorings.
                </p>
              )}
            </section>

            <PrintFooter page={1} total={totalPages} variant="onDark" />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 2: 01 · BASIS & KAPITALVERTEILUNG ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner chapterLabel="01 · BASIS & KAPITALVERTEILUNG" dateDE={dateDE} />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num="01"
            title="Basisdaten, Haushaltsbilanz & Kapitalverteilung"
            takeaway={`Bei ${fmtPrintPct(data.savingsRatePct, 1, 1)} Sparquote und ${fmtPrintEuro(
              hasDebts ? data.netWorthEuro : data.grossAssetsEuro
            )} ${hasDebts ? 'Nettovermögen' : 'Gesamtvermögen'} sind ${data.fundamentStrongCount} von ${data.fundamentTotalChecks} Fundament-Kriterien erfüllt.`}
          />

          <MetricStrip
            items={[
              {
                label: 'Monatliches Netto',
                value: fmtPrintEuroPerMonth(data.monthlyNetEuro),
                sub: `Jahr ${fmtPrintEuro(data.monthlyNetEuro * 12)}`,
              },
              {
                label: 'Notgroschen',
                value: fmtPrintEuro(data.emergencyCurrentEuro),
                sub: `Ziel ${fmtPrintEuro(data.emergencyTargetEuro)} (${data.emergencyMonths}\u00a0Mt.)`,
                color:
                  data.emergencyCurrentEuro >= data.emergencyTargetEuro
                    ? C.sage
                    : C.copperOnLight,
              },
              {
                label: 'Inv.-Reserve',
                value: fmtPrintEuro(data.reserveCurrentEuro),
                sub: 'Für gestaffelte Käufe',
              },
              {
                label: 'Fundament-Check',
                value: `${data.fundamentStrongCount} / ${data.fundamentTotalChecks}`,
                sub: 'Kriterien erfüllt',
                color:
                  data.fundamentStrongCount >= data.fundamentTotalChecks - 1
                    ? C.sage
                    : C.copperOnLight,
              },
            ]}
          />

          {/* Profil & Haushaltsbilanz */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1.1fr',
              gap: '8mm',
              marginBottom: '7.5mm',
            }}
          >
            <section>
              <SectionLabel left="Rahmendaten & Profil" />
              <table className="yc-editorial-table">
                <tbody>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Alter → Zielalter</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.age} → {data.targetAge}&nbsp;J. ({data.horizonYears}&nbsp;J.)
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Familien- &amp; Güterstand</td>
                    <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {familyClean}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Kinder / Kirchensteuer</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.childrenCount} ·{' '}
                      {data.churchTaxPct > 0
                        ? `${fmtPrintPct(data.churchTaxPct, 0, 0)} KiSt`
                        : 'Keine KiSt'}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Bundesland</td>
                    <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {bundeslandClean}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Dynamik / Inflation</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintPct(data.savingsDynamicPct, 1, 1)} /{' '}
                      {fmtPrintPct(data.inflationPct, 1, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Gesetzl. Rente (heute)</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      ab {data.pensionAge}&nbsp;J. · ca.{' '}
                      {fmtPrintEuroPerMonth(data.pensionNetTodayEuro)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section>
              <SectionLabel left="Haushaltsbilanz" right="Monat & Jahr" />
              <table className="yc-editorial-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Position</th>
                    <th style={{ textAlign: 'right' }}>Monat</th>
                    <th style={{ textAlign: 'right' }}>Jahr</th>
                    <th style={{ textAlign: 'right' }}>Anteil</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Fixkosten</td>
                    <td className="yc-num" style={{ textAlign: 'right' }}>
                      {fmtPrintEuro(data.monthlyFixedEuro)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right' }}>
                      {fmtPrintEuro(data.monthlyFixedEuro * 12)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right' }}>
                      {fmtPrintPct(
                        data.monthlyNetEuro > 0
                          ? (data.monthlyFixedEuro / data.monthlyNetEuro) * 100
                          : 0,
                        1,
                        1
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>Freizeit &amp; Puffer</td>
                    <td
                      className="yc-num"
                      style={{
                        textAlign: 'right',
                        color: data.monthlyFreeEuro < 0 ? C.terracotta : C.inkPrimary,
                      }}
                    >
                      {fmtPrintEuro(data.monthlyFreeEuro)}
                    </td>
                    <td
                      className="yc-num"
                      style={{
                        textAlign: 'right',
                        color: data.monthlyFreeEuro < 0 ? C.terracotta : C.inkPrimary,
                      }}
                    >
                      {fmtPrintEuro(data.monthlyFreeEuro * 12)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right' }}>
                      {fmtPrintPct(
                        data.monthlyNetEuro > 0
                          ? (Math.max(0, data.monthlyFreeEuro) / data.monthlyNetEuro) * 100
                          : 0,
                        1,
                        1
                      )}
                    </td>
                  </tr>
                  <tr className="yc-row-accent">
                    <td style={{ color: C.copperOnLight }}>Vermögensaufbau</td>
                    <td
                      className="yc-num"
                      style={{ textAlign: 'right', color: C.copperOnLight }}
                    >
                      {fmtPrintEuro(data.monthlySavingsEuro)}
                    </td>
                    <td
                      className="yc-num"
                      style={{ textAlign: 'right', color: C.copperOnLight }}
                    >
                      {fmtPrintEuro(data.monthlySavingsEuro * 12)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', color: C.inkPrimary }}>
                      {fmtPrintPct(data.savingsRatePct, 1, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 600 }}>Netto-Einkommen</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.monthlyNetEuro)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.monthlyNetEuro * 12)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintPct(100, 1, 1)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div style={{ marginTop: '3mm' }}>
                <SegmentedBarSvg
                  height={7}
                  segments={[
                    { label: 'Fixkosten', value: Math.max(0, data.monthlyFixedEuro), color: ALLOC_COLORS.einzelaktien },
                    { label: 'Freizeit', value: Math.max(0, data.monthlyFreeEuro), color: ALLOC_COLORS.notgroschen },
                    { label: 'Aufbau', value: Math.max(0, data.monthlySavingsEuro), color: ALLOC_COLORS.etfs },
                  ]}
                />
              </div>
            </section>
          </div>

          {/* Kapital-Donut links + Positions-Tabelle rechts (ohne doppelten Balken!) */}
          <section style={{ marginBottom: '6mm' }}>
            <SectionLabel
              left="Kapitalverteilung (sicher → offensiv)"
              right={
                hasDebts
                  ? `Verbindlichkeiten: ${fmtPrintEuro(data.debtsEuro)}`
                  : `Brutto · Rendite ${fmtPrintPct(data.weightedReturnPct, 2, 2)} p.\u00a0a.`
              }
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '52mm 1fr',
                gap: '7mm',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3mm' }}>
                <CapitalDonutSvg
                  segments={allocSegments}
                  grossAssetsEuro={data.grossAssetsEuro}
                  debtsEuro={data.debtsEuro}
                  sizePx={178}
                />
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '1.2mm 3mm',
                    fontFamily: FONT_SANS_STACK,
                    fontSize: '6.3pt',
                    color: C.inkSecondary,
                  }}
                >
                  {allocSegments.map((seg) => (
                    <span
                      key={seg.label}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '1.2mm', whiteSpace: 'nowrap' }}
                    >
                      <span
                        style={{
                          width: '5.5px',
                          height: '5.5px',
                          backgroundColor: seg.color,
                          display: 'inline-block',
                        }}
                      />
                      <span>{seg.label}</span>
                    </span>
                  ))}
                </div>
              </div>

              <table className="yc-editorial-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', width: '40%' }}>Position</th>
                    <th style={{ textAlign: 'left', width: '20%' }}>Rolle</th>
                    <th style={{ textAlign: 'right', width: '13%' }}>Rendite</th>
                    <th style={{ textAlign: 'right', width: '11%' }}>Anteil</th>
                    <th style={{ textAlign: 'right', width: '16%' }}>Betrag</th>
                  </tr>
                </thead>
                <tbody>
                  {assetRows.slice(0, 10).map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'yc-row-zebra' : undefined}>
                      <td style={{ fontWeight: 500 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            width: '5.5px',
                            height: '5.5px',
                            backgroundColor: row.color,
                            marginRight: '1.8mm',
                            verticalAlign: 'middle',
                          }}
                        />
                        {row.name}
                      </td>
                      <td style={{ color: C.inkSecondary, fontSize: '7.4pt' }}>{row.role}</td>
                      <td className="yc-num" style={{ textAlign: 'right' }}>
                        {fmtPrintPct(row.expectedReturnPct, 2, 1)}
                      </td>
                      <td className="yc-num" style={{ textAlign: 'right' }}>
                        {fmtPrintPct(row.sharePct, 1, 1)}
                      </td>
                      <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {fmtPrintEuro(row.amountEuro)}
                      </td>
                    </tr>
                  ))}

                  {debtRows.length > 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: '1.4mm 0 0.8mm 0',
                          borderTop: `0.9pt solid ${C.espressoBanner}`,
                          borderBottom: 'none',
                          fontSize: '6pt',
                          fontWeight: 600,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: C.terracotta,
                        }}
                      >
                        Abzüglich Verbindlichkeiten
                      </td>
                    </tr>
                  )}
                  {debtRows.map((d) => (
                    <tr key={d.id}>
                      <td style={{ color: C.terracotta, fontWeight: 500 }}>{d.name}</td>
                      <td style={{ color: C.inkSecondary, fontSize: '7.4pt' }}>Verbindlichkeit</td>
                      <td className="yc-num" style={{ textAlign: 'right', color: C.inkSecondary }}>
                        —
                      </td>
                      <td className="yc-num" style={{ textAlign: 'right', color: C.inkSecondary }}>
                        —
                      </td>
                      <td
                        className="yc-num"
                        style={{ textAlign: 'right', fontWeight: 600, color: C.terracotta }}
                      >
                        {fmtPrintEuro(d.amountEuro)}
                      </td>
                    </tr>
                  ))}

                  <tr className="yc-row-espresso">
                    <td colSpan={3} style={{ color: C.ivoryText }}>
                      {hasDebts ? 'Gesamtvermögen (Netto)' : 'Gesamtvermögen'}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', color: C.copperOnDark }}>
                      {fmtPrintPct(100, 1, 1)}
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', color: C.ivoryText }}>
                      {fmtPrintEuro(hasDebts ? data.netWorthEuro : data.grossAssetsEuro)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <div style={{ marginTop: 'auto' }}>
            <AnalystNote
              text={
                data.emergencyCurrentEuro >= data.emergencyTargetEuro
                  ? `Der Notgroschen ist vollständig gedeckt — jeder weitere Euro aus dem monatlichen Überschuss arbeitet direkt für dein langfristiges Ziel.`
                  : `Bis zum vollen Notgroschen fehlen noch ${fmtPrintEuro(
                      data.emergencyTargetEuro - data.emergencyCurrentEuro
                    )}. Erst bei voller Liquiditätsreserve schützt das Depot dich wirklich vor ungeplanten Verkäufen.`
              }
            />
            <PremisesLine
              text={`Annahmen: Bruttovermögen ${fmtPrintEuro(
                data.grossAssetsEuro
              )} · gewichtete Rendite ${fmtPrintPct(
                data.weightedReturnPct,
                2,
                2
              )} p.\u00a0a. nominal (real ca. ${fmtPrintPct(
                data.realReturnPct,
                2,
                2
              )} bei ${fmtPrintPct(data.inflationPct, 1, 1)} Inflation) · vor Steuern.`}
            />
            <PrintFooter page={pFundament} total={totalPages} />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 3: 02 · DEPOT-TRACKER (RUHIGES LEERBLATT / POSITIONEN) ===================== */}
      {positionChunks.map((chunk, chunkIdx) => {
        const pageNumber = pTrackerStart + chunkIdx;
        const hasPositions = data.trackerPositions.length > 0;
        return (
          <div
            key={`tracker-page-${chunkIdx}`}
            className="yc-print-page yc-print-page--flush-top"
          >
            <InnerPageBanner
              chapterLabel={`02 · DEPOT-TRACKER & ANALYSE${
                positionChunks.length > 1
                  ? ` (${chunkIdx + 1}/${positionChunks.length})`
                  : ''
              }`}
              dateDE={dateDE}
            />
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                padding: '8mm 16mm 12mm 16mm',
                boxSizing: 'border-box',
              }}
            >
              <ChapterTitle
                num="02"
                title="Depot-Tracker, Positionen & Ausschüttungen"
                takeaway={
                  hasPositions
                    ? `${data.trackerPositions.length} erfasste Wertpapiere mit ${fmtPrintEuro(
                        data.trackerTotalValueEuro
                      )} Marktwert und ca. ${fmtPrintEuro(
                        data.trackerAnnualDividendEuro
                      )} erwarteten Ausschüttungen pro Jahr.`
                    : 'Bestandsaufnahme der Einzelpositionen als Ergänzung zur Vermögensübersicht in Kapitel 01.'
                }
              />

              {!hasPositions ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    fontFamily: FONT_SANS_STACK,
                    paddingBottom: '12mm',
                  }}
                >
                  <div
                    style={{
                      borderTop: `0.7pt solid ${C.espressoBanner}`,
                      borderBottom: `0.6pt solid ${C.hairline}`,
                      backgroundColor: C.parchmentSoft,
                      padding: '8mm 9mm',
                      marginBottom: '12mm',
                    }}
                  >
                    <p
                      style={{
                        margin: '0 0 2mm 0',
                        fontSize: '6.2pt',
                        fontWeight: 600,
                        letterSpacing: '0.18em',
                        textTransform: 'uppercase',
                        color: C.copperOnLight,
                      }}
                    >
                      Status · Kein Einzeltitel-Bestand
                    </p>
                    <p
                      className="yc-print-serif"
                      style={{
                        fontFamily: FONT_SERIF_STACK,
                        fontSize: '14pt',
                        fontWeight: 400,
                        color: C.inkPrimary,
                        margin: '0 0 3mm 0',
                        lineHeight: 1.25,
                      }}
                    >
                      Derzeit keine Einzelpositionen hinterlegt
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '8.4pt',
                        lineHeight: 1.6,
                        color: C.inkSecondary,
                        maxWidth: '140mm',
                      }}
                    >
                      Alle Kennzahlen dieses Plans beruhen aktuell auf deinen Vermögensblöcken
                      aus Kapitel 01 (Brutto{' '}
                      <strong className="yc-num" style={{ color: C.inkPrimary }}>
                        {fmtPrintEuro(data.grossAssetsEuro)}
                      </strong>
                      ). Sobald du Wertpapiere mit Stückzahl oder Kaufbetrag erfasst, erscheinen
                      hier automatisch Einstandswerte, laufende Kosten (TER), Regionen-Gewichtung
                      und Ausschüttungen.
                    </p>
                  </div>

                  <SectionLabel left="Einrichtung in drei Schritten" />
                  <div>
                    {[
                      {
                        nr: '01',
                        title: 'Wertpapiere erfassen',
                        desc: 'ETFs, Einzelaktien, Anleihen oder Edelmetalle über Name, Ticker oder ISIN eintragen.',
                      },
                      {
                        nr: '02',
                        title: 'Einstandskurse ergänzen',
                        desc: 'Grundlage für Buchgewinn, persönliche Ausschüttungsrendite und die FIFO-Betrachtung in Kapitel 11.',
                      },
                      {
                        nr: '03',
                        title: 'Freistellungsauftrag abstimmen',
                        desc: `Zusätzlich zu Ausschüttungen fallen aus Cash-Beständen geschätzt ca. ${fmtPrintEuro(
                          data.fsaCashInterestHintEuro
                        )}/J. Zinserträge an.`,
                      },
                    ].map((step) => (
                      <div
                        key={step.nr}
                        style={{
                          display: 'flex',
                          gap: '5mm',
                          padding: '4.8mm 0',
                          borderBottom: `0.5pt solid ${C.hairlineLight}`,
                        }}
                      >
                        <span
                          className="yc-num"
                          style={{
                            fontSize: '9.5pt',
                            fontWeight: 600,
                            color: C.copperOnLight,
                            width: '7mm',
                            flexShrink: 0,
                          }}
                        >
                          {step.nr}
                        </span>
                        <div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: '8.7pt',
                              fontWeight: 600,
                              color: C.inkPrimary,
                            }}
                          >
                            {step.title}
                          </p>
                          <p
                            style={{
                              margin: '1.2mm 0 0 0',
                              fontSize: '7.9pt',
                              lineHeight: 1.48,
                              color: C.inkSecondary,
                            }}
                          >
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  {chunkIdx === 0 && (
                    <MetricStrip
                      items={[
                        {
                          label: 'Depotwert',
                          value: fmtPrintEuro(data.trackerTotalValueEuro),
                          sub:
                            data.trackerCostBasisEuro !== null
                              ? `Einstand ${fmtPrintEuro(data.trackerCostBasisEuro)}`
                              : `${data.trackerPositions.length} Positionen`,
                        },
                        {
                          label: 'Buchergebnis',
                          value:
                            data.trackerGainEuro !== null
                              ? fmtPrintSignedEuro(data.trackerGainEuro)
                              : '—',
                          sub:
                            data.trackerGainPct !== null
                              ? `${data.trackerGainPct >= 0 ? '+' : ''}${fmtPrintPct(
                                  data.trackerGainPct,
                                  1,
                                  1
                                )}`
                              : `TER ${fmtPrintPct(data.trackerWeightedTerPct, 2, 2)}`,
                          color:
                            data.trackerGainEuro === null
                              ? C.inkPrimary
                              : data.trackerGainEuro >= 0
                                ? C.sage
                                : C.terracotta,
                        },
                        {
                          label: 'Ausschüttung / J.',
                          value: `ca. ${fmtPrintEuro(data.trackerAnnualDividendEuro)}`,
                          sub: `Rendite ${fmtPrintPct(data.trackerDividendYieldPct, 2, 2)}${
                            data.trackerYocPct !== null
                              ? ` · YoC ${fmtPrintPct(data.trackerYocPct, 2, 2)}`
                              : ''
                          }`,
                          color: C.copperOnLight,
                        },
                        {
                          label: 'USA-Gewicht',
                          value: `ca. ${fmtPrintPct(data.trackerUsSharePct, 1, 1)}`,
                          sub: `FSA-Bedarf ca. ${fmtPrintEuro(
                            data.trackerAnnualDividendEuro + data.fsaCashInterestHintEuro
                          )}`,
                        },
                      ]}
                    />
                  )}

                  <SectionLabel
                    left="Depot-Positionen"
                    right={`TER gew. ${fmtPrintPct(data.trackerWeightedTerPct, 2, 2)} p.\u00a0a.`}
                  />
                  <table className="yc-editorial-table" style={{ marginBottom: '6mm' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left', width: '31%' }}>Wertpapier</th>
                        <th style={{ textAlign: 'left', width: '11%' }}>Ticker</th>
                        <th style={{ textAlign: 'left', width: '14%' }}>Depot</th>
                        <th style={{ textAlign: 'left', width: '9%' }}>Typ</th>
                        <th style={{ textAlign: 'right', width: '11%' }}>Einstand</th>
                        <th style={{ textAlign: 'right', width: '11%' }}>Marktwert</th>
                        <th style={{ textAlign: 'right', width: '13%' }}>Ergebnis</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chunk.map((pos, idx) => (
                        <tr
                          key={pos.id}
                          className={idx % 2 === 1 ? 'yc-row-zebra' : undefined}
                        >
                          <td style={{ fontWeight: 500 }}>{pos.name}</td>
                          <td className="yc-num" style={{ color: C.inkSecondary }}>
                            {pos.ticker}
                          </td>
                          <td style={{ color: C.inkSecondary }}>{pos.accountName}</td>
                          <td style={{ color: C.inkSecondary }}>{pos.distLabel}</td>
                          <td className="yc-num" style={{ textAlign: 'right' }}>
                            {pos.costEuro !== null ? fmtPrintEuro(pos.costEuro) : '—'}
                          </td>
                          <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                            {fmtPrintEuro(pos.valueEuro)}
                          </td>
                          <td
                            className="yc-num"
                            style={{
                              textAlign: 'right',
                              fontWeight: 600,
                              color:
                                pos.gainEuro === null
                                  ? C.inkSecondary
                                  : pos.gainEuro >= 0
                                    ? C.sage
                                    : C.terracotta,
                            }}
                          >
                            {pos.gainEuro !== null ? fmtPrintSignedEuro(pos.gainEuro) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {chunkIdx === positionChunks.length - 1 &&
                    data.trackerTopHoldings.length > 0 && (
                      <section>
                        <SectionLabel
                          left="Größte Einzelwerte (inkl. ETF-Aufschlüsselung)"
                          right={`USA-Anteil ca. ${fmtPrintPct(
                            data.trackerUsSharePct,
                            1,
                            1
                          )}`}
                        />
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            columnGap: '8mm',
                          }}
                        >
                          {data.trackerTopHoldings.slice(0, 10).map((h) => {
                            const maxWeight = Math.max(
                              1,
                              ...data.trackerTopHoldings.slice(0, 10).map((x) => x.weightPct)
                            );
                            return (
                              <HorizontalBarRow
                                key={h.ticker}
                                label={`${h.ticker} · ${h.name}`}
                                subLabel={`ca. ${fmtPrintEuro(h.euro)}`}
                                valueLabel={fmtPrintPct(h.weightPct, 1, 1)}
                                ratio={h.weightPct / maxWeight}
                                color={ALLOC_COLORS.etfs}
                              />
                            );
                          })}
                        </div>
                      </section>
                    )}
                </div>
              )}

              <div style={{ marginTop: 'auto' }}>
                <PremisesLine
                  text={
                    hasPositions
                      ? `Annahmen: Marktwert ${fmtPrintEuro(
                          data.trackerTotalValueEuro
                        )} · gewichtete TER ${fmtPrintPct(
                          data.trackerWeightedTerPct,
                          2,
                          2
                        )} p.\u00a0a. · Daten werden ausschließlich lokal im Browser verarbeitet.`
                      : `Annahmen: Ohne Einzelpositionen greift die Vermögensverteilung aus Kapitel 01 (Brutto ${fmtPrintEuro(
                          data.grossAssetsEuro
                        )}).`
                  }
                />
                <PrintFooter page={pageNumber} total={totalPages} />
              </div>
            </div>
          </div>
        );
      })}

      {/* ===================== SEITE 4: 03 · 04 EINSTIEG & KOSTEN-RÖNTGEN ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel="03 · EINSTIEG & 04 · KOSTEN-RÖNTGEN"
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num="03 · 04"
            title="Einstiegs-Strategie & Gebühren-Röntgen"
            takeaway={`Über ${data.costHorizonYears}\u00a0Jahre bewahrt die schlanke ETF-Struktur ca. ${fmtPrintEuro(
              data.costFeeDragEuro
            )} vor laufenden Produktkosten und entgangenem Zinseszins.`}
          />

          {/* 03: Eine ruhige Bühne (keine redundante KPI-Leiste!) */}
          <section style={{ marginBottom: '10mm' }}>
            <SectionLabel
              left="03 · Einmalanlage vs. Gestaffelte Tranchen"
              right={`${fmtPrintEuro(data.entryInvestAmountEuro)} · ${data.entryDurationLabel} (${data.entryCadenceLabel})`}
            />

            <div style={{ padding: '2mm 0' }}>
              <HorizontalBarRow
                label="Sofort-Investition (100 % ab Tag 1)"
                subLabel="Höchster statistischer Erwartungswert"
                valueLabel={fmtPrintEuro(data.entryLumpSumEndEuro)}
                ratio={data.entryLumpSumEndEuro / maxEntryEnd}
                color={ALLOC_COLORS.etfs}
                barHeightMm={4.2}
                marginBottomMm={3.8}
              />
              <HorizontalBarRow
                label={`Tranchen-Plan (${data.entryDurationLabel})`}
                subLabel="Glättet Einstiegskurse bei Rücksetzern"
                valueLabel={fmtPrintEuro(data.entryDcaEndEuro)}
                ratio={data.entryDcaEndEuro / maxEntryEnd}
                color={C.sage}
                barHeightMm={4.2}
                marginBottomMm={3.8}
              />
              <HorizontalBarRow
                label="Abwarten in Cash"
                subLabel={`Differenz zur Sofort-Anlage: \u2212${fmtPrintEuro(
                  Math.max(0, data.entryLumpSumEndEuro - data.entryWaitCashEndEuro)
                )}`}
                valueLabel={fmtPrintEuro(data.entryWaitCashEndEuro)}
                ratio={data.entryWaitCashEndEuro / maxEntryEnd}
                color={ALLOC_COLORS.notgroschen}
                barHeightMm={4.2}
                marginBottomMm={1}
              />
            </div>
          </section>

          {/* 04: Eine ruhige Bühne + kompakte Kostendifferenz-Zeile */}
          <section style={{ marginBottom: '10mm' }}>
            <SectionLabel
              left={`04 · Kosten-Röntgen über ${data.costHorizonYears} Jahre`}
              right={`Differenz ${fmtPrintPct(feeDiffPpt, 2, 2).replace('\u00a0%', '')}\u00a0Prozentpunkte p.\u00a0a.`}
            />

            <div style={{ padding: '2mm 0 4mm 0' }}>
              <HorizontalBarRow
                label="Kostengünstiger ETF"
                subLabel={`${fmtPrintPct(data.costEtfFeePct, 2, 2)} p.\u00a0a.`}
                valueLabel={fmtPrintEuro(data.costEtfEndEuro)}
                ratio={data.costEtfEndEuro / maxCostEnd}
                color={C.sage}
                barHeightMm={4.4}
                marginBottomMm={3.8}
              />
              <HorizontalBarRow
                label="Vergleichsfonds (Bank / Aktiv)"
                subLabel={`${fmtPrintPct(data.costBankFeePct, 2, 2)} p.\u00a0a.`}
                valueLabel={fmtPrintEuro(data.costBankEndEuro)}
                ratio={data.costBankEndEuro / maxCostEnd}
                color={ALLOC_COLORS.reserve}
                barHeightMm={4.4}
                marginBottomMm={3.8}
              />
              <HorizontalBarRow
                label="Gebühren- & Zinseszinsverlust"
                subLabel={`entspricht ca. ${data.costLostWorkMonths}\u00a0Monats-Netto (Basis ${fmtPrintEuroPerMonth(data.monthlyNetEuro)})`}
                valueLabel={`\u2212${fmtPrintEuro(data.costFeeDragEuro)}`}
                ratio={data.costFeeDragEuro / maxCostEnd}
                color={C.terracotta}
                barHeightMm={4.4}
                marginBottomMm={1}
              />
            </div>
          </section>

          {/* Sauber getrennte Haushalts- & Sparraten-Hebel-Karten */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              backgroundColor: C.parchmentSoft,
              borderTop: `0.6pt solid ${C.hairline}`,
              borderBottom: `0.6pt solid ${C.hairline}`,
              fontFamily: FONT_SANS_STACK,
            }}
          >
            <div style={{ padding: '5.5mm 6mm' }}>
              <p
                style={{
                  margin: '0 0 1.6mm 0',
                  fontSize: '6pt',
                  fontWeight: 600,
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  color: C.copperOnLight,
                }}
              >
                Erfasste Abos &amp; Verträge
              </p>
              <p
                className="yc-num"
                style={{ margin: 0, fontSize: '14pt', fontWeight: 600, color: C.inkPrimary }}
              >
                {fmtPrintEuroPerMonth(data.subscriptionsMonthlyEuro)}
              </p>
              <p style={{ margin: '1.4mm 0 0 0', fontSize: '7.4pt', color: C.inkSecondary }}>
                {data.subscriptionsCount} erfasste Verträge · Jahreswert{' '}
                <span className="yc-num">
                  {fmtPrintEuro(data.subscriptionsMonthlyEuro * 12)}
                </span>
              </p>
              <p style={{ margin: '1mm 0 0 0', fontSize: '6.9pt', color: C.inkFooter }}>
                Haushalts-Fixkosten (S.&nbsp;2):{' '}
                <span className="yc-num">{fmtPrintEuroPerMonth(data.monthlyFixedEuro)}</span>
              </p>
            </div>

            <div style={{ padding: '5.5mm 6mm', borderLeft: `0.5pt solid ${C.hairline}` }}>
              <p
                style={{
                  margin: '0 0 1.6mm 0',
                  fontSize: '6pt',
                  fontWeight: 600,
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  color: C.sage,
                }}
              >
                100-€-Sparraten-Hebel ({data.horizonYears}&nbsp;J.)
              </p>
              <p
                className="yc-num"
                style={{ margin: 0, fontSize: '14pt', fontWeight: 600, color: C.sage }}
              >
                +{fmtPrintEuro(data.challenge100GainEuro)}
              </p>
              <p style={{ margin: '1.4mm 0 0 0', fontSize: '7.4pt', color: C.inkSecondary }}>
                Zusätzliche +100&nbsp;€/Mt. aus gekündigten Verträgen wachsen bis Zielalter{' '}
                {data.targetAge} zu diesem Mehrbetrag an.
              </p>
            </div>
          </section>

          <div style={{ marginTop: 'auto' }}>
            <PremisesLine
              text={`Annahmen: Kosten-Röntgen auf Basis von ${fmtPrintEuro(
                data.securitiesCapitalEuro ?? data.investedCapitalEuro
              )} Wertpapier-/Sachwertkapital (ohne Immobilien) + ${fmtPrintEuroPerMonth(
                data.monthlySavingsEuro
              )} Sparrate über ${data.costHorizonYears}\u00a0J. · Rendite vor Produktkosten · ${fmtPrintPct(
                data.inflationPct,
                1,
                1
              )} Inflation · vor Steuern. Differenz ${fmtPrintPct(
                feeDiffPpt,
                2,
                2
              ).replace('\u00a0%', '')}\u00a0Prozentpunkte p.\u00a0a.`}
            />
            <PrintFooter page={pEinstiegKosten} total={totalPages} />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 5: 05 · 06 LEBENSPLAN & IMMOBILIE (bzw. nur 06 im Vorschau-Modus) ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel={
            isPreview
              ? '06 · IMMOBILIE (MIETEN VS. KAUFEN)'
              : '05 · LEBENSPLAN & 06 · IMMOBILIE'
          }
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num={isPreview ? '06' : '05 · 06'}
            title={
              isPreview
                ? 'Immobilien-Bilanz · Mieten vs. Kaufen'
                : 'Lebensereignisse, Sparziele & Immobilien-Bilanz'
            }
            takeaway={
              isPreview
                ? `${data.immoWinnerSummary}.`
                : `Nach geplanten Ereignissen liegt das Zielvermögen bei ${fmtPrintEuro(
                    data.lifePlanEndWithEventsEuro
                  )}. ${data.immoWinnerSummary}.`
            }
          />

          {!isPreview && (
          <section style={{ marginBottom: '8mm' }}>
            <SectionLabel
              left="05 · Lebensereignisse & Spartöpfe"
              right={`Effekt ggü. Basis: ${fmtPrintSignedEuro(data.lifePlanDeltaEuro)}`}
            />

            {data.activeLifeEvents.length > 0 ? (
              <table className="yc-editorial-table" style={{ marginBottom: '4mm' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', width: '48%' }}>Lebensereignis</th>
                    <th style={{ textAlign: 'left', width: '24%' }}>Zeitfenster</th>
                    <th style={{ textAlign: 'right', width: '28%' }}>Auswirkung</th>
                  </tr>
                </thead>
                <tbody>
                  {data.activeLifeEvents.slice(0, 6).map((ev, idx) => (
                    <tr
                      key={ev.id}
                      className={idx % 2 === 1 ? 'yc-row-zebra' : undefined}
                    >
                      <td style={{ fontWeight: 500 }}>{ev.title}</td>
                      <td style={{ color: C.inkSecondary }}>{ev.ageLabel}</td>
                      <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatLifeEventImpact(ev.impactLabel)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p
                style={{
                  fontFamily: FONT_SANS_STACK,
                  fontSize: '8pt',
                  color: C.inkSecondary,
                  margin: '0 0 4.5mm 0',
                  padding: '3mm 4mm',
                  backgroundColor: C.parchmentSoft,
                  borderBottom: `0.5pt solid ${C.hairline}`,
                }}
              >
                Aktuell sind keine zusätzlichen Lebensereignisse aktiviert — die Planung folgt
                der durchgängigen Basis-Linie.
              </p>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1.25fr',
                gap: '8mm',
                alignItems: 'center',
                fontFamily: FONT_SANS_STACK,
                paddingTop: '1mm',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '6.1pt',
                    color: C.inkSecondary,
                    textTransform: 'uppercase',
                    letterSpacing: '0.13em',
                    fontWeight: 600,
                  }}
                >
                  Separate Sparziele ({data.activeGoalsCount} aktiv)
                </span>
                <p
                  className="yc-num"
                  style={{
                    margin: '1.2mm 0 0 0',
                    fontSize: '10.2pt',
                    fontWeight: 600,
                    color: C.inkPrimary,
                  }}
                >
                  {fmtPrintEuro(data.activeGoalsSavedSumEuro)}{' '}
                  <span style={{ color: C.inkSecondary, fontWeight: 400 }}>
                    von {fmtPrintEuro(data.activeGoalsTargetSumEuro)}
                  </span>
                </p>
              </div>
              <HorizontalBarRow
                label="Gesamtfortschritt Sparziele"
                valueLabel={fmtPrintPct(goalSavedPct, 1, 1)}
                ratio={goalSavedPct / 100}
                color={C.sage}
                marginBottomMm={0}
              />
            </div>
          </section>
          )}

          {/* 06: 25-Jahres-Vermögenskurve (SVG) + kompakte Eckdaten-Spalte */}
          <section style={{ marginBottom: '5.5mm' }}>
            <SectionLabel
              left={`06 · Mieten + ETF-Depot vs. Eigenheim (${data.immoHorizonYears}\u00a0Jahre)`}
              right={`Differenz: ${fmtPrintSignedEuro(data.immoRentEndNetEuro - data.immoBuyEndNetEuro)}`}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.35fr 0.9fr',
                gap: '6.5mm',
                alignItems: 'start',
              }}
            >
              <div
                style={{
                  backgroundColor: C.parchmentSoft,
                  borderTop: `0.6pt solid ${C.hairline}`,
                  borderBottom: `0.6pt solid ${C.hairline}`,
                  padding: '3.5mm 3mm 2.5mm 3mm',
                }}
              >
                <p
                  style={{
                    margin: '0 0 2mm 1mm',
                    fontFamily: FONT_SANS_STACK,
                    fontSize: '6pt',
                    fontWeight: 600,
                    letterSpacing: '0.13em',
                    textTransform: 'uppercase',
                    color: C.inkSecondary,
                  }}
                >
                  Nettovermögen über {data.immoHorizonYears}&nbsp;Jahre
                </p>
                <ImmoComparisonCurveSvg
                  horizonYears={data.immoHorizonYears}
                  startEquityEuro={data.immoEquityEuro}
                  purchasePriceEuro={data.immoPurchasePriceEuro}
                  loanEuro={data.immoLoanEuro}
                  buyEndNetEuro={data.immoBuyEndNetEuro}
                  rentEndNetEuro={data.immoRentEndNetEuro}
                />
              </div>

              <table className="yc-editorial-table">
                <tbody>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Kaufpreis</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.immoPurchasePriceEuro)}
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Nebenkosten</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.immoClosingCostsEuro)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Eigenkapital</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.immoEquityEuro)}
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Darlehen</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.immoLoanEuro)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>
                      Bankrate ({fmtPrintPct(data.immoInterestRatePct, 2, 1)} /{' '}
                      {fmtPrintPct(data.immoRepaymentPct, 1, 1)})
                    </td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuroPerMonth(data.immoMonthlyRateY1Euro)}
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Kaltmiete heute</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuroPerMonth(data.immoMonthlyRentEuro)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>
                      Break-even (Startjahr)
                    </td>
                    <td
                      className="yc-num"
                      style={{ textAlign: 'right', fontWeight: 600, color: C.copperOnLight }}
                    >
                      ca. {fmtPrintEuroPerMonth(data.immoBreakEvenRentEuro)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <div style={{ marginTop: 'auto' }}>
            <PremisesLine
              text={`Annahmen: Zinsbindung ${
                data.immoFixedYears > 0 ? `${data.immoFixedYears}\u00a0J.` : 'fest'
              } · Anschlussrate ca. ${fmtPrintEuroPerMonth(
                data.immoFollowupRateEuro
              )} · „Break-even (Startjahr)“ vergleicht laufende Zins- & Instandhaltungskosten des 1.\u00a0Jahres abzgl. anteiliger Wertsteigerung (nicht die ${
                data.immoHorizonYears
              }-J.-Endwertdifferenz).`}
            />
            <PrintFooter page={pLebensplanImmo} total={totalPages} />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 6: 07 · 08 PROJEKTION & STRESSTEST (bzw. nur 07 Basis im Vorschau-Modus) ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel={
            isPreview
              ? '07 · PROJEKTION (SZENARIEN & ZIEL-RECHNER)'
              : '07 · PROJEKTION & 08 · STRESSTEST'
          }
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num={isPreview ? '07' : '07 · 08'}
            title={
              isPreview
                ? 'Vermögensprojektion & Ziel-Rückwärtsrechner'
                : 'Vermögenskorridor & Krisen-Belastbarkeit'
            }
            takeaway={
              isPreview
                ? `Im Basis-Plan wächst das Bruttovermögen in ${data.projHorizonYears}\u00a0Jahren auf ca. ${fmtPrintEuro(
                    data.projPlanEndEuro
                  )} (vor Steuern).`
                : `Im Basis-Plan wächst das Finanzvermögen in ${data.projHorizonYears}\u00a0Jahren auf ca. ${fmtPrintEuro(
                    data.projPlanEndEuro
                  )} (Zielchance Monte Carlo: ${fmtPrintPct(data.mcSuccessProbPct, 0, 0)}).`
            }
          />

          {/* 07: Im Vorschau-Modus nur die offenen Basis-Szenarien (kein Monte-Carlo / Coast-FIRE!) */}
          <section style={{ marginBottom: '8mm' }}>
            <SectionLabel
              left={
                isPreview
                  ? `07 · Szenarien über ${data.projHorizonYears}\u00a0Jahre`
                  : `07 · Monte-Carlo-Fächer & Szenarien (${data.projHorizonYears}\u00a0Jahre)`
              }
              right={`Basis ${fmtPrintPct(data.projBaseReturnPct, 2, 2)} p.\u00a0a. · Einzahlungen ${fmtPrintEuro(
                data.projContribTotalEuro
              )}`}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isPreview ? '1fr' : '1.45fr 0.85fr',
                gap: '6mm',
                alignItems: 'center',
              }}
            >
              {!isPreview && (
              <div
                style={{
                  backgroundColor: C.parchmentSoft,
                  borderTop: `0.6pt solid ${C.hairline}`,
                  borderBottom: `0.6pt solid ${C.hairline}`,
                  padding: '3mm 2.5mm 2mm 2.5mm',
                }}
              >
                <p
                  style={{
                    margin: '0 0 1.5mm 1.5mm',
                    fontFamily: FONT_SANS_STACK,
                    fontSize: '5.9pt',
                    fontWeight: 600,
                    letterSpacing: '0.13em',
                    textTransform: 'uppercase',
                    color: C.inkSecondary,
                  }}
                >
                  Schwankungsbreite P10 – P90 (500 Pfade)
                </p>
                <MonteCarloFanSvg
                  horizonYears={data.projHorizonYears}
                  startGrossEuro={data.financialStartEuro ?? data.grossAssetsEuro}
                  planEndEuro={data.projPlanEndEuro}
                  mcP10Euro={data.mcP10Euro}
                  mcP50Euro={data.mcP50Euro}
                  mcP90Euro={data.mcP90Euro}
                  targetCapitalEuro={data.targetCapitalEuro}
                />
              </div>
              )}

              <table className="yc-editorial-table">
                <tbody>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Vorsichtig (−2&nbsp;%-Pkt.)</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {fmtPrintEuro(data.projLowEndEuro)}
                    </td>
                  </tr>
                  <tr className="yc-row-accent">
                    <td style={{ color: C.copperOnLight }}>Basis-Plan</td>
                    <td
                      className="yc-num"
                      style={{ textAlign: 'right', fontWeight: 600, color: C.copperOnLight }}
                    >
                      {fmtPrintEuro(data.projPlanEndEuro)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Optimistisch (+2&nbsp;%-Pkt.)</td>
                    <td
                      className="yc-num"
                      style={{ textAlign: 'right', fontWeight: 600, color: C.sage }}
                    >
                      {fmtPrintEuro(data.projHighEndEuro)}
                    </td>
                  </tr>
                  {!isPreview && (
                    <>
                      <tr className="yc-row-zebra">
                        <td style={{ color: C.inkSecondary }}>P50 (Median MC)</td>
                        <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                          {fmtPrintEuro(data.mcP50Euro)}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ color: C.inkSecondary }}>Zielchance ({fmtPrintEuro(data.targetCapitalEuro)})</td>
                        <td className="yc-num" style={{ textAlign: 'right', fontWeight: 700 }}>
                          {fmtPrintPct(data.mcSuccessProbPct, 0, 0)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 07 Zone 02: Ziel-Rückwärtsrechner (nur Vorschau-Ausgabe — offen!) */}
          {isPreview && (
            <section style={{ marginBottom: '8mm' }}>
              <SectionLabel
                left={`07 · Ziel-Rückwärtsrechner (${fmtPrintEuro(data.targetCapitalEuro)} in ${data.projHorizonYears}\u00a0Jahren)`}
                right={
                  data.projTargetHitYear !== null
                    ? `Erreicht in ca. ${data.projTargetHitYear}\u00a0J.`
                    : `Aktuell ${fmtPrintEuro(data.projPlanEndEuro)} im Basis-Plan`
                }
              />
              <MetricStrip
                marginBottom="0"
                items={[
                  {
                    label: 'Mindest-Rendite',
                    value: data.projRequiredAlreadyFunded
                      ? '0,0 % p.\u00a0a.'
                      : typeof data.projRequiredReturnPct === 'number'
                        ? `ca. ${fmtPrintPct(data.projRequiredReturnPct, 1, 1)} p.\u00a0a.`
                        : '> 24 % p.\u00a0a.',
                    sub: 'Für exakt das Zielkapital',
                    color: C.copperOnLight,
                  },
                  {
                    label: 'Aktuelle Plan-Rendite',
                    value: `${fmtPrintPct(data.projBaseReturnPct, 2, 2)} p.\u00a0a.`,
                    sub: `Basis ${fmtPrintEuro(data.grossAssetsEuro)} + ${fmtPrintEuroPerMonth(data.monthlySavingsEuro)}`,
                  },
                  {
                    label:
                      data.projRequiredAlreadyFunded ||
                      (typeof data.projRequiredReturnPct === 'number' &&
                        data.projBaseReturnPct >= data.projRequiredReturnPct)
                        ? 'Puffer'
                        : 'Lücke',
                    value: data.projRequiredAlreadyFunded
                      ? 'gedeckt'
                      : typeof data.projRequiredReturnPct === 'number'
                        ? `${data.projBaseReturnPct - data.projRequiredReturnPct >= 0 ? '+' : '\u2212'}${fmtPrintPct(
                            Math.abs(data.projBaseReturnPct - data.projRequiredReturnPct),
                            1,
                            1
                          ).replace('\u00a0%', '')}\u00a0%-Pkt.`
                        : 'zu groß',
                    sub:
                      data.projRequiredAlreadyFunded ||
                      (typeof data.projRequiredReturnPct === 'number' &&
                        data.projBaseReturnPct >= data.projRequiredReturnPct)
                        ? 'Auf Zielkurs'
                        : 'Sparrate oder Zeit prüfen',
                    color:
                      data.projRequiredAlreadyFunded ||
                      (typeof data.projRequiredReturnPct === 'number' &&
                        data.projBaseReturnPct >= data.projRequiredReturnPct)
                        ? C.sage
                        : C.terracotta,
                  },
                ]}
              />
            </section>
          )}

          {/* 08: Crash-Erholungskurve + kompakte 4er-Leiste (nur freigeschaltet) */}
          {!isPreview && (
          <section style={{ marginBottom: '5mm' }}>
            <SectionLabel
              left={`08 · Stresstest (\u2212${fmtPrintPct(
                data.stressMarketDropPct,
                0,
                0
              )} Aktienmarkt)`}
              right={`Gesamtdepot ca. \u2212${fmtPrintPct(data.stressDepotDropPct, 1, 1)}`}
            />

            <MetricStrip
              items={[
                {
                  label: 'Buchrückgang heute',
                  value: `\u2212${fmtPrintEuro(data.stressLossTodayEuro)}`,
                  sub: `Tiefstand ${fmtPrintEuro(data.stressTroughEuro)}`,
                  color: C.terracotta,
                },
                {
                  label: 'Bei Zielkapital',
                  value: `\u2212${fmtPrintEuro(data.stressLossAtTargetEuro)}`,
                  sub: `Auf ${fmtPrintEuro(data.targetCapitalEuro)}`,
                  color: C.terracotta,
                },
                {
                  label: 'Erholung (mit Sparplan)',
                  value: data.stressRecoveryWithSavingsLabel,
                  sub: `Ohne: ${data.stressRecoveryNoSavingsLabel}`,
                  color: C.sage,
                },
                {
                  label: `Job-Pause (${data.stressJobLossMonths}\u00a0Mt.)`,
                  value: data.stressJobLossCovered ? 'Gedeckt ✓' : 'Lücke prüfen',
                  sub: `Notgroschen ${fmtPrintEuro(data.emergencyCurrentEuro)}`,
                  color: data.stressJobLossCovered ? C.sage : C.terracotta,
                },
              ]}
            />

            <div
              style={{
                backgroundColor: C.parchmentSoft,
                borderTop: `0.6pt solid ${C.hairline}`,
                borderBottom: `0.6pt solid ${C.hairline}`,
                padding: '3.2mm 4mm 2.5mm 4mm',
              }}
            >
              <p
                style={{
                  margin: '0 0 1.5mm 0',
                  fontFamily: FONT_SANS_STACK,
                  fontSize: '5.9pt',
                  fontWeight: 600,
                  letterSpacing: '0.13em',
                  textTransform: 'uppercase',
                  color: C.inkSecondary,
                }}
              >
                Erholungskurve ab Tiefpunkt ({fmtPrintEuro(data.stressTroughEuro)}) zurück auf {fmtPrintEuro(data.financialStartEuro ?? data.grossAssetsEuro)}
              </p>
              <CrashRecoveryCurveSvg
                startGrossEuro={data.financialStartEuro ?? data.grossAssetsEuro}
                troughEuro={data.stressTroughEuro}
                monthlySavingsEuro={data.monthlySavingsEuro}
                annualReturnPct={data.weightedReturnPct}
              />
            </div>
          </section>
          )}

          <div style={{ marginTop: 'auto' }}>
            {!isPreview && (
              <AnalystNote
                text={
                  data.stressLossTodayEuro <= 0
                    ? `Im aktuellen Finanz-Mix entsteht bei einem ${fmtPrintPct(
                        data.stressMarketDropPct,
                        0,
                        0
                      )}-Aktienmarkt-Einbruch kein direkter Buchrückgang (Immobilien werden separat geführt).`
                    : `Ein fortlaufender Sparplan verkürzt die Erholung nach einem ${fmtPrintPct(
                        data.stressMarketDropPct,
                        0,
                        0
                      )}-Einbruch von ${data.stressRecoveryNoSavingsLabel} auf ${data.stressRecoveryWithSavingsLabel}${
                        data.stressRecoveryWithSavingsLabel.endsWith('.') ? '' : '.'
                      }`
                }
              />
            )}
            <PremisesLine
              text={
                isPreview
                  ? `Basis: ${fmtPrintEuro(data.financialStartEuro ?? data.grossAssetsEuro)} Finanzvermögen · ${fmtPrintPct(
                      data.projBaseReturnPct,
                      2,
                      2
                    )} p.\u00a0a. · ${fmtPrintPct(
                      data.inflationPct,
                      1,
                      1
                    )} Inflation · vor Steuern. Schwankungsbreite (Zone\u00a003), Meilenstein-Fahrplan und Stresstest sind Teil des Mentorings.`
                  : `Basis: ${fmtPrintEuro(data.financialStartEuro ?? data.grossAssetsEuro)} Finanzvermögen · ${fmtPrintPct(
                      data.projBaseReturnPct,
                      2,
                      2
                    )} p.\u00a0a. · ${fmtPrintPct(
                      data.inflationPct,
                      1,
                      1
                    )} Inflation · vor Steuern. Coast-FIRE-Berechnung siehe Kapitel 10 (Seite\u00a0${pStellEntnahme}).`
              }
            />
            <PrintFooter page={pProjektionStress} total={totalPages} />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 7: 09 · 10 STELLSCHRAUBEN & ENTNAHME & RENTE (nur freigeschaltet) ===================== */}
      {!isPreview && (
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel="09 · STELLSCHRAUBEN & 10 · ENTNAHME & RENTE"
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num="09 · 10"
            title="Vermögenshebel, Freiheit & Ruhestands-Architektur"
            takeaway={`+150\u00a0€/Mt. Sparrate bringen ca. +${fmtPrintEuro(
              data.leverPlus150SaveDeltaEuro
            )}. Für volle Unabhängigkeit (Full FIRE) kalkuliert das Modell ${fmtPrintEuro(
              data.fullFireTargetEuro
            )} real.`}
          />

          <section style={{ marginBottom: '8mm' }}>
            <SectionLabel
              left="09 · Isolierter Vergleich der drei Haupthebel"
              right={`Basis-Plan: ${fmtPrintEuro(data.projPlanEndEuro)}`}
            />

            <div style={{ marginBottom: '3mm' }}>
              <HorizontalBarRow
                label="Hebel 1 · +150 €/Mt. Sparrate"
                subLabel="Direktester steuerbarer Hebel"
                valueLabel={`+${fmtPrintEuro(data.leverPlus150SaveDeltaEuro)}`}
                ratio={data.leverPlus150SaveDeltaEuro / maxLeverDelta}
                color={C.sage}
                barHeightMm={3.8}
              />
              <HorizontalBarRow
                label="Hebel 2 · +3 Jahre Anlagedauer"
                subLabel="Später Zinseszins-Effekt"
                valueLabel={`+${fmtPrintEuro(data.leverPlus3YearsDeltaEuro)}`}
                ratio={data.leverPlus3YearsDeltaEuro / maxLeverDelta}
                color={ALLOC_COLORS.etfs}
                barHeightMm={3.8}
              />
              <HorizontalBarRow
                label="Hebel 3 · +1,0 %-Pkt. Rendite p. a."
                subLabel="Geringere Kosten & Aktienquote"
                valueLabel={`+${fmtPrintEuro(data.leverPlus1PctReturnDeltaEuro)}`}
                ratio={data.leverPlus1PctReturnDeltaEuro / maxLeverDelta}
                color={ALLOC_COLORS.einzelaktien}
                barHeightMm={3.8}
                marginBottomMm={1.5}
              />
            </div>

            <p
              style={{
                margin: 0,
                fontFamily: FONT_SANS_STACK,
                fontSize: '7.4pt',
                color: C.inkSecondary,
                paddingTop: '1.8mm',
                borderTop: `0.5pt solid ${C.hairlineLight}`,
              }}
            >
              Test-Allokation:{' '}
              <strong style={{ color: C.inkPrimary }}>{data.customAllocSummary}</strong> →
              simulierter Zielwert{' '}
              <strong className="yc-num" style={{ color: C.copperOnLight }}>
                {fmtPrintEuro(data.customPlanEndEuro)}
              </strong>
            </p>
          </section>

          <section style={{ marginBottom: '6mm' }}>
            <SectionLabel
              left="10 · Freiheits-Stufen & Rentenlücke"
              right={`Ausgaben ${fmtPrintEuroPerMonth(
                data.fireSpendingTodayEuro
              )} · SWR ${fmtPrintPct(data.fireSwrPct, 1, 1)} · Ausstieg ${data.fireExitAge}\u00a0J.`}
            />

            <MetricStrip
              marginBottom="6mm"
              items={[
                {
                  label: `01 · Coast FIRE (${data.age}\u00a0J.)`,
                  value: fmtPrintEuro(data.coastFireTargetEuro),
                  sub: `${fmtPrintPct(realReturnFirePct, 1, 1)} real · ${yearsToExit}\u00a0J.`,
                },
                {
                  label: '02 · Barista FIRE',
                  value: fmtPrintEuro(data.baristaFireTargetEuro),
                  sub: `bei ${fmtPrintEuroPerMonth(baristaImpliedNet)} Teilzeit`,
                  color: C.sage,
                },
                {
                  label: '03 · Full FIRE',
                  value: fmtPrintEuro(data.fullFireTargetEuro),
                  sub: `Vor Steuer (SWR ${fmtPrintPct(data.fireSwrPct, 1, 1)})`,
                  color: C.copperOnLight,
                },
              ]}
            />

            {/* KORRIGIERTE RENTENLÜCKE: BEIDE SPALTEN REAL & NOMINAL! */}
            <table className="yc-editorial-table" style={{ marginBottom: '6.5mm' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', width: '48%' }}>
                    Rentenlücke ab Alter {data.pensionAge} (in {yearsToPension}&nbsp;J.)
                  </th>
                  <th style={{ textAlign: 'right', width: '26%' }}>Heute (real)</th>
                  <th style={{ textAlign: 'right', width: '26%' }}>Zum Start (nominal)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Monatliche Versorgungslücke</td>
                  <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                    {fmtPrintEuroPerMonth(gapToday)}
                  </td>
                  <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                    ca. {fmtPrintEuroPerMonth(gapNom)}
                  </td>
                </tr>
                <tr className="yc-row-zebra">
                  <td>Kapitalbedarf mit Kapitalverzehr</td>
                  <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                    {fmtPrintEuro(depleteRealEuro)}
                  </td>
                  <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                    ca. {fmtPrintEuro(depleteNomEuro)}
                  </td>
                </tr>
                <tr>
                  <td>Kapitalbedarf mit Kapitalerhalt</td>
                  <td
                    className="yc-num"
                    style={{ textAlign: 'right', fontWeight: 600, color: C.copperOnLight }}
                  >
                    {fmtPrintEuro(preserveRealEuro)}
                  </td>
                  <td
                    className="yc-num"
                    style={{ textAlign: 'right', fontWeight: 600, color: C.copperOnLight }}
                  >
                    ca. {fmtPrintEuro(preserveNomEuro)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* 3-Töpfe-Puffer mit expliziter Jahres-Basis */}
            <SectionLabel
              left="3-Töpfe-Puffer gegen Reihenfolge-Risiko"
              right={`Basis: ${fmtPrintEuroPerMonth(gapToday)} Lücke = ${fmtPrintEuro(annualGapEuro)}/J.`}
            />
            <SegmentedBarSvg
              height={16}
              segments={[
                { label: 'Cash', value: data.bucketCashEuro, color: ALLOC_COLORS.notgroschen },
                { label: 'Reserve', value: data.bucketReserveEuro, color: ALLOC_COLORS.etfs },
                { label: 'ETF-Kern', value: data.bucketEquityEuro, color: ALLOC_COLORS.einzelaktien },
              ]}
            />
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: '4mm',
                marginTop: '2.8mm',
                fontFamily: FONT_SANS_STACK,
                fontSize: '7.4pt',
              }}
            >
              <div>
                <span
                  style={{
                    display: 'inline-block',
                    width: '6px',
                    height: '6px',
                    backgroundColor: ALLOC_COLORS.notgroschen,
                    marginRight: '1.5mm',
                  }}
                />
                <span style={{ color: C.inkSecondary }}>
                  Topf 1 · Cash ({data.bucketCashYears}&nbsp;J.)
                </span>
                <strong
                  className="yc-num"
                  style={{ display: 'block', marginTop: '0.8mm', fontSize: '9.6pt', color: C.inkPrimary }}
                >
                  {fmtPrintEuro(data.bucketCashEuro)}
                </strong>
              </div>
              <div>
                <span
                  style={{
                    display: 'inline-block',
                    width: '6px',
                    height: '6px',
                    backgroundColor: ALLOC_COLORS.etfs,
                    marginRight: '1.5mm',
                  }}
                />
                <span style={{ color: C.inkSecondary }}>
                  Topf 2 · Reserve ({data.bucketReserveYears}&nbsp;J.)
                </span>
                <strong
                  className="yc-num"
                  style={{ display: 'block', marginTop: '0.8mm', fontSize: '9.6pt', color: C.inkPrimary }}
                >
                  {fmtPrintEuro(data.bucketReserveEuro)}
                </strong>
              </div>
              <div>
                <span
                  style={{
                    display: 'inline-block',
                    width: '6px',
                    height: '6px',
                    backgroundColor: ALLOC_COLORS.einzelaktien,
                    marginRight: '1.5mm',
                  }}
                />
                <span style={{ color: C.inkSecondary }}>Topf 3 · ETF-Kern</span>
                <strong
                  className="yc-num"
                  style={{ display: 'block', marginTop: '0.8mm', fontSize: '9.6pt', color: C.inkPrimary }}
                >
                  {fmtPrintEuro(data.bucketEquityEuro)}
                </strong>
              </div>
            </div>
          </section>

          <div style={{ marginTop: 'auto' }}>
            <PremisesLine
              text={`Annahmen: Coast-FIRE-Basis = Full-FIRE ${fmtPrintEuro(
                data.fullFireTargetEuro
              )} real · ${fmtPrintPct(realReturnFirePct, 2, 2)} reale Rendite · ${yearsToExit}\u00a0J. bis Ausstieg. Rentenlücke nominal hochgerechnet mit ${fmtPrintPct(
                data.inflationPct,
                1,
                1
              )} Inflation über ${yearsToPension}\u00a0J. · SWR ${fmtPrintPct(data.fireSwrPct, 1, 1)} · vor Steuern.`}
            />
            <PrintFooter page={pStellEntnahme} total={totalPages} />
          </div>
        </div>
      </div>

      )}

      {/* ===================== SEITE 8: 11 · STEUERN, FIFO & VERMÄCHTNIS (bzw. nur Vorabpauschale im Vorschau-Modus) ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel={
            isPreview
              ? '11 · VORABPAUSCHALE 2026 (AUSZUG)'
              : '11 · STEUERN, FIFO & VERMÄCHTNIS'
          }
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '8mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num="11"
            title={
              isPreview
                ? 'Vorabpauschale 2026 & Steuer-Rücklage'
                : 'Steuerstundung, Vorabpauschale & Vermächtnis'
            }
            takeaway={
              isPreview
                ? `Geschätzte Vorabpauschale 2026 nach Teilfreistellung: ca. ${fmtPrintEuro(
                    data.vorabAfterTfsEuro
                  )} (BMF-Basiszins ${fmtPrintPct(data.vorabBasiszinsPct, 2, 2)}).`
                : `Mit FIFO-Splitting lassen sich bei einem Verkauf von ${fmtPrintEuro(
                    data.fifoWithdrawalEuro
                  )} ca. ${fmtPrintEuro(
                    data.fifoTaxDeferredEuro
                  )} Steuer liquiditätswirksam stunden (Stand 2026).`
            }
          />

          <section style={{ marginBottom: '7.5mm' }}>
            <SectionLabel
              left={
                isPreview
                  ? 'Vorabpauschale 2026'
                  : 'FIFO-Splitting & Vorabpauschale 2026'
              }
              right={`Eff. Aktien-ETF-Steuer: ${fmtPrintPct(
                data.taxAbgeltungEffEtfPct,
                2,
                2
              )} (30\u00a0% Teilfreistellung${
                data.taxKiStPct > 0 ? ` · ${fmtPrintPct(data.taxKiStPct, 0, 0)} KiSt` : ''
              })`}
            />

            {!isPreview && (
            <div style={{ marginBottom: '4.5mm' }}>
              <HorizontalBarRow
                label={`Steuer bei 1 ETF-Topf (Verkauf ${fmtPrintEuro(data.fifoWithdrawalEuro)})`}
                valueLabel={fmtPrintEuro(data.fifoTaxSingleDepotEuro)}
                ratio={data.fifoTaxSingleDepotEuro / maxFifoTax}
                color={ALLOC_COLORS.reserve}
                barHeightMm={3.8}
              />
              <HorizontalBarRow
                label={
                  data.fifoSplitYears > 0
                    ? `Steuer mit ${data.fifoSplitYears}-Jahres-Splitting`
                    : 'Splitting derzeit inaktiv'
                }
                subLabel={`Stundung +${fmtPrintEuro(data.fifoTaxDeferredEuro)}`}
                valueLabel={fmtPrintEuro(data.fifoTaxSplitDepotEuro)}
                ratio={data.fifoTaxSplitDepotEuro / maxFifoTax}
                color={C.sage}
                barHeightMm={3.8}
                marginBottomMm={0}
              />
            </div>
            )}

            <MetricStrip
              marginBottom="0"
              items={[
                {
                  label: 'Vorabpauschale 2026',
                  value: `ca. ${fmtPrintEuro(data.vorabAfterTfsEuro)}`,
                  sub: `BMF ${fmtPrintPct(data.vorabBasiszinsPct, 2, 2)} · nach Teilfreistellung`,
                  color: C.copperOnLight,
                },
                {
                  label: 'Geschätzte Steuer',
                  value: `ca. ${fmtPrintEuro(data.vorabEstimatedTaxEuro)}`,
                  sub: 'Bei vollem Freibetrag 0\u00a0€',
                },
                {
                  label: 'Sparer-Pauschbetrag',
                  value: `${fmtPrintEuro(fsaFreeAfterVpEuro)} frei`,
                  sub: `ca. ${fmtPrintEuro(usedByVpEuro)} genutzt von ${fmtPrintEuro(data.fsaAllowanceTotalEuro)}`,
                  color: fsaFreeAfterVpEuro > 0 ? C.sage : C.copperOnLight,
                },
              ]}
            />
          </section>

          {/* 3-Generationen-Exponentialkurve (SVG, nur freigeschaltet) */}
          {!isPreview && (
          <section style={{ marginBottom: '6mm' }}>
            <SectionLabel
              left={`3-Generationen-Zinseszins (0 → ${data.horizonYears + 60}\u00a0Jahre)`}
              right={`Übertrags-Modus: ${data.erbTransferModeLabel}`}
            />

            <div
              style={{
                backgroundColor: C.parchmentSoft,
                borderTop: `0.6pt solid ${C.hairline}`,
                borderBottom: `0.6pt solid ${C.hairline}`,
                padding: '3.5mm 4mm 2.5mm 4mm',
                marginBottom: '5.5mm',
              }}
            >
              <GenerationsCurveSvg
                startGrossEuro={data.financialStartEuro ?? data.grossAssetsEuro}
                stage1Years={data.horizonYears}
                gen1EndEuro={data.gen1EndEuro}
                gen2EndEuro={data.gen2EndEuro}
                gen3EndEuro={data.gen3EndEuro}
                inflationPct={data.inflationPct}
              />
            </div>

            <table className="yc-editorial-table">
              <tbody>
                <tr>
                  <td style={{ width: '38%', color: C.inkSecondary }}>
                    Freibetrag Hauptempfänger (§&nbsp;16&nbsp;ErbStG)
                  </td>
                  <td className="yc-num" style={{ fontWeight: 600 }}>
                    {fmtPrintEuro(data.erbPrimaryAllowanceEuro)}{' '}
                    <span style={{ color: C.inkSecondary, fontWeight: 400 }}>
                      (bei Schenkung alle 10 Jahre erneut nutzbar)
                    </span>
                  </td>
                </tr>
                <tr className="yc-row-zebra">
                  <td style={{ color: C.inkSecondary }}>
                    Gesetzliche Erbfolge (ohne Testament)
                  </td>
                  <td style={{ color: C.inkPrimary }}>{refinedLegalOrder}</td>
                </tr>
              </tbody>
            </table>
          </section>
          )}

          <div style={{ marginTop: 'auto' }}>
            <AnalystNote text="Die Vorabpauschale wird beim späteren Verkauf vollständig angerechnet — sie begrenzt nur das unbefristete Aufschieben der Steuer." />
            <PremisesLine
              text={
                isPreview
                  ? `Annahmen: Aktien-ETF mit 30\u00a0% Teilfreistellung · Stand 2026 (BMF-Basiszins ${fmtPrintPct(
                      data.vorabBasiszinsPct,
                      2,
                      2
                    )}). Die vollständige 13-Bereiche-Auswertung (inkl. FIFO-Splitting, §\u00a023\u00a0EStG, Vermächtnis, Checklisten und Notfall-Ordner) ist Teil des Mentorings. Keine Steuer- oder Rechtsberatung.`
                  : `Annahmen: Aktien-ETF mit 30\u00a0% Teilfreistellung · Stand 2026 (BMF-Basiszins ${fmtPrintPct(
                      data.vorabBasiszinsPct,
                      2,
                      2
                    )}) · 3-Generationen-Kurve auf Brutto-Basis (${fmtPrintPct(
                      data.weightedReturnPct,
                      2,
                      2
                    )} p.\u00a0a. nominal, reale Werte bei ${fmtPrintPct(
                      data.inflationPct,
                      1,
                      1
                    )} Inflation). Keine Steuer- oder Rechtsberatung.`
              }
            />
            <PrintFooter page={pSteuernVermaechtnis} total={totalPages} />
          </div>
        </div>
      </div>

      {/* ===================== SEITE 9: 13 · REGELN, YAGIBASAN-SCORE & UMSETZUNG (nur freigeschaltet) ===================== */}
      {!isPreview && (
      <div className="yc-print-page yc-print-page--flush-top">
        <InnerPageBanner
          chapterLabel="13 · REGELN, YAGIBASAN-SCORE & UMSETZUNG"
          dateDE={dateDE}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '7.5mm 16mm 12mm 16mm',
            boxSizing: 'border-box',
          }}
        >
          <ChapterTitle
            num="13"
            title="Yagibasan-Score, Grundsätze & Umsetzung"
            takeaway={`Aktueller Yagibasan-Score: ${fmtPrintPct(
              data.maturityScorePct,
              0,
              0
            )} — ${data.modulesDoneCount} von ${data.modulesTotalCount} Modulen und ${data.emergencyDoneCount} von ${data.emergencyTotalCount} Notfall-Bereichen dokumentiert.`}
          />

          {/* Echtes Vektor-6-Säulen-Hexagon links + 6 individuelle #1-To-dos rechts */}
          <section style={{ marginBottom: '5.5mm' }}>
            <SectionLabel
              left="6-Säulen-Hexagon"
              right={`Gesamt: ${fmtPrintPct(data.maturityScorePct, 0, 0)} (Ziel ≥\u00a080\u00a0%)`}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '68mm 1fr',
                gap: '6mm',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  backgroundColor: C.parchmentSoft,
                  borderTop: `0.6pt solid ${C.hairline}`,
                  borderBottom: `0.6pt solid ${C.hairline}`,
                  padding: '2mm 1.5mm',
                }}
              >
                <PillarHexagonSvg pillars={data.pillars} />
              </div>

              <div>
                {data.pillars.map((p) => {
                  const clamped = Math.min(100, Math.max(0, Math.round(p.score)));
                  const actionHint = getSpecificPillarTodo(p, data);
                  return (
                    <HorizontalBarRow
                      key={p.id}
                      label={`${p.num} · ${p.title}`}
                      subLabel={actionHint}
                      valueLabel={`${clamped}\u00a0%`}
                      ratio={clamped / 100}
                      color={resolvePillarColor(clamped)}
                      barHeightMm={2.6}
                      marginBottomMm={2.5}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '7.5mm',
              marginBottom: '5.5mm',
            }}
          >
            <section>
              <SectionLabel left="IPS-Grundsätze" />
              <table className="yc-editorial-table">
                <tbody>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Einzelaktien-Limit</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      max. {fmtPrintPct(data.ipsMaxStockPct, 0, 0)}
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Krypto-Limit</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      max. {fmtPrintPct(maxCryptoPct, 0, 0)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Rebalancing</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.ipsRebalanceLabel}
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Verkaufs-Bedenkzeit</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.ipsCoolDownHours}&nbsp;Std.
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Manifest-Status</td>
                    <td
                      style={{
                        textAlign: 'right',
                        fontWeight: 600,
                        color: data.manifestSigned ? C.sage : C.inkSecondary,
                      }}
                    >
                      {data.manifestSigned ? 'Bestätigt ✓' : 'Noch nicht bestätigt'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section>
              <SectionLabel left="Umsetzungs-Status" />
              <table className="yc-editorial-table">
                <tbody>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>16-Modul-Checkliste</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.modulesDoneCount} / {data.modulesTotalCount} erledigt
                    </td>
                  </tr>
                  <tr className="yc-row-zebra">
                    <td style={{ color: C.inkSecondary }}>Notfall-Ordner</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.emergencyDoneCount} / {data.emergencyTotalCount} erfasst
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: C.inkSecondary }}>Quartals-Audit</td>
                    <td className="yc-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {data.auditDoneCount} / {data.auditTotalCount} geprüft
                    </td>
                  </tr>
                  {data.recentDecisionsSummary.slice(0, 2).map((d, idx) => (
                    <tr
                      key={`${d.date}-${d.title}`}
                      className={idx === 0 ? 'yc-row-zebra' : undefined}
                    >
                      <td className="yc-num" style={{ color: C.inkSecondary }}>
                        {fmtPrintDate(d.date)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 500 }}>{d.title}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Nächste 90 Tage · Top-3-Fokus (dynamisch aus den größten offenen Lücken) */}
          {top3Focus.length > 0 && (
            <section style={{ marginBottom: '5.5mm' }}>
              <SectionLabel left="Nächste 90 Tage · Top-3-Fokus" right="Größter Hebel im Yagibasan-Score" />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  backgroundColor: C.parchmentSoft,
                  borderTop: `0.6pt solid ${C.hairline}`,
                  borderBottom: `0.6pt solid ${C.hairline}`,
                  fontFamily: FONT_SANS_STACK,
                }}
              >
                {top3Focus.map((item, idx) => (
                  <div
                    key={item.nr}
                    style={{
                      padding: '3.2mm 3.5mm',
                      borderLeft: idx === 0 ? 'none' : `0.5pt solid ${C.hairline}`,
                    }}
                  >
                    <span
                      className="yc-num"
                      style={{
                        fontSize: '6pt',
                        fontWeight: 600,
                        letterSpacing: '0.14em',
                        color: C.copperOnLight,
                      }}
                    >
                      {`${item.nr} · +${item.gapPts}\u00a0Pkt. offen`}
                    </span>
                    <p
                      style={{
                        margin: '1mm 0 0.6mm 0',
                        fontSize: '7.8pt',
                        fontWeight: 600,
                        color: C.inkPrimary,
                      }}
                    >
                      {item.pillarTitle}
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '7pt',
                        lineHeight: 1.35,
                        color: C.inkSecondary,
                      }}
                    >
                      {item.action}
                    </p>
                  </div>
                ))}
              </div>
              {isPreview && (
                <p
                  style={{
                    margin: '3.8mm 0 0 0',
                    paddingTop: '2.8mm',
                    borderTop: '0.5pt solid rgba(201, 122, 96, 0.22)',
                    fontSize: '6.8pt',
                    lineHeight: 1.4,
                    color: C.mutedOnDark,
                  }}
                >
                  Die vollständige 13-Bereiche-Auswertung (inkl. Lebensplan, Stresstest,
                  Stellschrauben, Entnahme &amp; Rente, FIFO/§&nbsp;23&nbsp;EStG,
                  Vermächtnis, Checklisten und Notfall-Ordner) ist Teil des
                  Mentorings.
                </p>
              )}
            </section>
          )}

          {/* Ruhiger Schluss-Gedanke */}
          <p
            className="yc-analyst-note"
            style={{
              margin: '0 0 5mm 0',
              fontFamily: FONT_SERIF_STACK,
              fontStyle: 'italic',
              fontSize: '8.3pt',
              lineHeight: 1.48,
              color: '#3f3730',
              borderLeft: `1.6pt solid ${C.copperOnLight}`,
              paddingLeft: '3.6mm',
            }}
          >
            Andere dokumentieren die Vergangenheit. Dieser Plan macht sichtbar, welche Zukunft
            aus deinen heutigen Entscheidungen entsteht — klar gerechnet, günstig umgesetzt und
            einmal im Jahr ruhig geprüft.
          </p>

          {/* Persönliche Notizen & großzügige 24-mm-Signatur */}
          <section style={{ marginTop: 'auto', fontFamily: FONT_SANS_STACK }}>
            <SectionLabel left="Persönliche Notizen" />
            <div style={{ marginBottom: '4mm' }}>
              {Array.from({ length: 2 }, (_, idx) => (
                <div
                  key={idx}
                  style={{
                    height: '7.5mm',
                    borderBottom: `0.45pt solid ${C.writingLine}`,
                  }}
                />
              ))}
            </div>

            {/* 24 mm Schreibhöhe über der Unterschriftslinie */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '16mm',
                paddingTop: '24mm',
                marginBottom: '5.5mm',
                fontSize: '7pt',
                color: C.inkSecondary,
              }}
            >
              <div
                style={{
                  borderTop: `0.6pt solid ${C.espressoBanner}`,
                  paddingTop: '1.6mm',
                }}
              >
                Ort, Datum · {dateDE}
              </div>
              <div
                style={{
                  borderTop: `0.6pt solid ${C.espressoBanner}`,
                  paddingTop: '1.6mm',
                }}
              >
                Unterschrift ({cleanOwner})
              </div>
            </div>

            <PrintFooter page={pRegelnFazit} total={totalPages} />
          </section>
        </div>
      </div>
      )}
    </div>,
    document.body
  );
};
