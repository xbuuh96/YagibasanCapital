import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Pencil,
  Plus,
  Repeat,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { getLocalTodayIso } from '../../dateUtils';
import { calcSection23HoldingInfo } from '../../section23DepotEngine';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_RULE,
} from '../../dashboardTheme';
import {
  calcHoldingDays,
  computePositionLedgerSummary,
  createDepotTransferTransactions,
  getFxRateToEur,
  getNextTxSeq,
  getTaxProfileForAsset,
  isHeldOverOneYear,
  makeTxId,
  sortTransactionsChronologically,
  validateTransactionDraft,
} from '../portfolioLedger';
import type {
  CatalogAsset,
  PortfolioAccount,
  PortfolioCurrency,
  PortfolioPosition,
  PortfolioSavingsPlanTemplate,
  PortfolioState,
  PortfolioTransaction,
  PortfolioTransactionType,
} from '../types';
import {
  formatDecimalForInput,
  formatEuroDe,
  formatIsoDateDe,
  formatSignedEuroDe,
  formatUnitsDe,
  parseFlexibleDecimal,
} from './portfolioFormatters';

export interface AssetLedgerTabProps {
  position: PortfolioPosition;
  asset?: CatalogAsset;
  portfolioState: PortfolioState;
  accounts: readonly PortfolioAccount[];
  onApplyLedgerChange: (nextState: {
    transactions: PortfolioTransaction[];
    positions?: PortfolioPosition[];
    savingsPlans?: PortfolioSavingsPlanTemplate[];
    toastMessage: string;
  }) => void;
}

const TX_TYPE_LABELS: Record<PortfolioTransactionType, string> = {
  buy: 'Kauf',
  savings_plan: 'Sparplan',
  sell: 'Verkauf',
  dividend: 'Dividende',
  split: 'Split',
  transfer_in: 'Eingang',
  transfer_out: 'Übertrag',
};

const FORM_TYPES: readonly { id: PortfolioTransactionType; label: string }[] = [
  { id: 'buy', label: 'Kauf' },
  { id: 'savings_plan', label: 'Sparplan' },
  { id: 'sell', label: 'Verkauf' },
  { id: 'dividend', label: 'Dividende' },
  { id: 'split', label: 'Split' },
  { id: 'transfer_out', label: 'Übertrag' },
];

export const AssetLedgerTab: React.FC<AssetLedgerTabProps> = ({
  position,
  asset,
  portfolioState,
  accounts,
  onApplyLedgerChange,
}) => {
  const todayIso = getLocalTodayIso();
  const allTxs = useMemo(
    () => portfolioState.transactions ?? [],
    [portfolioState.transactions]
  );
  const posTxs = useMemo(
    () =>
      sortTransactionsChronologically(
        allTxs.filter((tx) => tx.positionId === position.id)
      ).reverse(),
    [allTxs, position.id]
  );

  const summary = useMemo(
    () =>
      computePositionLedgerSummary(
        position,
        allTxs,
        portfolioState.fxUsdToEur,
        asset
      ),
    [position, allTxs, portfolioState.fxUsdToEur, asset]
  );

  const taxProfile = useMemo(
    () => getTaxProfileForAsset(position, asset),
    [position, asset]
  );

  const activeSavingsPlans = useMemo(
    () =>
      (portfolioState.savingsPlans ?? []).filter(
        (sp) => sp.positionId === position.id
      ),
    [portfolioState.savingsPlans, position.id]
  );

  const otherAccounts = useMemo(
    () => accounts.filter((a) => a.id !== position.accountId),
    [accounts, position.accountId]
  );

  const accountNameById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  // Buchungs-Formular Zustand
  const [formOpen, setFormOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txType, setTxType] = useState<PortfolioTransactionType>('buy');
  const [date, setDate] = useState(todayIso);
  const [quantityRaw, setQuantityRaw] = useState('');
  const [priceRaw, setPriceRaw] = useState('');
  const [currency, setCurrency] = useState<PortfolioCurrency>(
    position.priceCurrency || 'EUR'
  );
  const [fxRaw, setFxRaw] = useState(() =>
    formatDecimalForInput(
      getFxRateToEur(position.priceCurrency || 'EUR', portfolioState.fxUsdToEur),
      4
    )
  );
  const [grossEurRaw, setGrossEurRaw] = useState('');
  const [feeEurRaw, setFeeEurRaw] = useState('');
  const [taxEurRaw, setTaxEurRaw] = useState('');
  const [withholdingTaxEurRaw, setWithholdingTaxEurRaw] = useState('');
  const [splitNumRaw, setSplitNumRaw] = useState('4');
  const [splitDenRaw, setSplitDenRaw] = useState('1');
  const [targetAccountId, setTargetAccountId] = useState(
    otherAccounts[0]?.id ?? ''
  );
  const [noteRaw, setNoteRaw] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = (nextType: PortfolioTransactionType = 'buy') => {
    setEditingTxId(null);
    setTxType(nextType);
    setDate(todayIso);
    setQuantityRaw('');
    const defCur = position.priceCurrency || 'EUR';
    setCurrency(defCur);
    setFxRaw(
      formatDecimalForInput(getFxRateToEur(defCur, portfolioState.fxUsdToEur), 4)
    );
    setPriceRaw(
      typeof position.currentPrice === 'number' && position.currentPrice > 0
        ? formatDecimalForInput(position.currentPrice, 4)
        : ''
    );
    setGrossEurRaw('');
    setFeeEurRaw('');
    setTaxEurRaw('');
    setWithholdingTaxEurRaw('');
    setSplitNumRaw('4');
    setSplitDenRaw('1');
    setTargetAccountId(otherAccounts[0]?.id ?? '');
    setNoteRaw('');
    setFormError(null);
  };

  const openEditTx = (tx: PortfolioTransaction) => {
    if (tx.type === 'transfer_in' || tx.type === 'transfer_out') {
      setFormError(
        'Depotüberträge sind atomar gekoppelt. Zum Korrigieren bitte löschen und neu anlegen.'
      );
      return;
    }
    setEditingTxId(tx.id);
    setTxType(tx.type);
    setDate(tx.date);
    setQuantityRaw(tx.quantity > 0 ? formatDecimalForInput(tx.quantity, 6) : '');
    setCurrency(tx.currency);
    setFxRaw(formatDecimalForInput(tx.fxRateToEur, 4));
    setPriceRaw(
      tx.priceOriginal > 0 ? formatDecimalForInput(tx.priceOriginal, 4) : ''
    );
    setGrossEurRaw(
      !tx.missingCostBasis && tx.grossAmountEur > 0
        ? formatDecimalForInput(tx.grossAmountEur, 2)
        : ''
    );
    setFeeEurRaw(tx.feeEur > 0 ? formatDecimalForInput(tx.feeEur, 2) : '');
    setTaxEurRaw(tx.taxEur > 0 ? formatDecimalForInput(tx.taxEur, 2) : '');
    setWithholdingTaxEurRaw(
      (tx.withholdingTaxEur ?? 0) > 0
        ? formatDecimalForInput(tx.withholdingTaxEur, 2)
        : ''
    );
    setSplitNumRaw(String(tx.splitRatioNumerator ?? 4));
    setSplitDenRaw(String(tx.splitRatioDenominator ?? 1));
    setNoteRaw(tx.note ?? '');
    setFormError(null);
    setFormOpen(true);
  };

  const parsedQty = parseFlexibleDecimal(quantityRaw) ?? 0;
  const parsedPrice = parseFlexibleDecimal(priceRaw) ?? 0;
  const parsedFx =
    currency === 'EUR'
      ? 1
      : parseFlexibleDecimal(fxRaw) ??
        getFxRateToEur(currency, portfolioState.fxUsdToEur);
  const parsedGrossManual = parseFlexibleDecimal(grossEurRaw);
  const parsedFee = Math.max(0, parseFlexibleDecimal(feeEurRaw) ?? 0);
  const parsedTax = Math.max(0, parseFlexibleDecimal(taxEurRaw) ?? 0);
  const parsedWithholding = Math.max(
    0,
    parseFlexibleDecimal(withholdingTaxEurRaw) ?? 0
  );

  const computedGrossEur =
    parsedGrossManual !== undefined && parsedGrossManual > 0
      ? parsedGrossManual
      : txType === 'dividend'
        ? parsedPrice > 0
          ? parsedPrice * (parsedQty > 0 ? parsedQty : 1) * parsedFx
          : 0
        : parsedQty > 0 && parsedPrice > 0
          ? parsedQty * parsedPrice * parsedFx
          : 0;

  // Live-FIFO-Vorschau für Verkäufe
  const sellPreview = useMemo(() => {
    if (txType !== 'sell' || parsedQty <= 0 || computedGrossEur <= 0) return null;
    const baseTxs = editingTxId
      ? allTxs.filter((t) => t.id !== editingTxId)
      : allTxs;
    const tempTx: PortfolioTransaction = {
      id: '__preview__',
      positionId: position.id,
      accountId: position.accountId,
      type: 'sell',
      date,
      seq: 999999,
      createdAt: new Date().toISOString(),
      quantity: parsedQty,
      priceOriginal: parsedPrice > 0 ? parsedPrice : computedGrossEur / parsedQty,
      currency,
      fxRateToEur: parsedFx,
      grossAmountEur: computedGrossEur,
      feeEur: parsedFee,
      taxEur: parsedTax,
      origin: 'manual',
    };
    const sim = computePositionLedgerSummary(
      position,
      [...baseTxs, tempTx],
      portfolioState.fxUsdToEur,
      asset
    );
    const slices = sim.realizedSlices.filter((s) => s.txId === '__preview__');
    const gainEur = slices.reduce((s, x) => s + x.realizedGainPreTaxEur, 0);
    const modelTax = slices.reduce((s, x) => s + x.modelTaxEur, 0);
    return {
      slices,
      gainEur,
      modelTax,
      oversell: sim.oversellWarningQty > 1e-6,
      oversellQty: sim.oversellWarningQty,
    };
  }, [
    txType,
    parsedQty,
    computedGrossEur,
    editingTxId,
    allTxs,
    position,
    date,
    parsedPrice,
    currency,
    parsedFx,
    parsedFee,
    parsedTax,
    portfolioState.fxUsdToEur,
    asset,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (txType === 'transfer_out' && !editingTxId) {
      if (!targetAccountId) {
        setFormError('Bitte zuerst ein zweites Depot anlegen.');
        return;
      }
      const res = createDepotTransferTransactions({
        sourcePosition: position,
        targetAccountId,
        existingPositions: portfolioState.positions,
        existingTransactions: allTxs,
        quantity: parsedQty,
        date,
        fxUsdToEur: portfolioState.fxUsdToEur,
        note: noteRaw,
      });
      if (!res.ok) {
        setFormError(res.message);
        return;
      }
      const nextPositions = res.targetPositionIsNew
        ? [...portfolioState.positions, res.targetPosition]
        : portfolioState.positions.map((p) =>
            p.id === res.targetPosition.id ? res.targetPosition : p
          );
      onApplyLedgerChange({
        transactions: [...allTxs, res.transferOutTx, res.transferInTx],
        positions: nextPositions,
        toastMessage: `Depotübertrag (${formatUnitsDe(parsedQty)} Stk.) inkl. ursprünglicher Kaufdaten verbucht.`,
      });
      setFormOpen(false);
      resetForm('buy');
      return;
    }

    const editingOrig = editingTxId
      ? allTxs.find((t) => t.id === editingTxId)
      : undefined;

    const draftBase: Omit<PortfolioTransaction, 'id' | 'seq' | 'createdAt'> = {
      positionId: position.id,
      accountId: position.accountId,
      type: txType,
      date,
      ts: editingOrig?.ts ?? new Date().toISOString(),
      quantity:
        txType === 'split'
          ? 0
          : txType === 'dividend'
            ? Math.max(0, parsedQty)
            : Math.round(parsedQty * 1_000_000) / 1_000_000,
      priceOriginal:
        txType === 'split'
          ? 0
          : Math.round(Math.max(0, parsedPrice) * 10000) / 10000,
      currency,
      fxRateToEur:
        currency === 'EUR' ? 1 : Math.round(Math.max(0.0001, parsedFx) * 1_000_000) / 1_000_000,
      grossAmountEur:
        txType === 'split' ? 0 : Math.round(computedGrossEur * 100) / 100,
      feeEur: txType === 'dividend' || txType === 'split' ? 0 : Math.round(parsedFee * 100) / 100,
      taxEur: txType === 'buy' || txType === 'savings_plan' || txType === 'split' ? 0 : Math.round(parsedTax * 100) / 100,
      ...(txType === 'dividend' && parsedWithholding > 0
        ? { withholdingTaxEur: Math.round(parsedWithholding * 100) / 100 }
        : {}),
      ...(txType === 'split'
        ? {
            splitRatioNumerator: parseFlexibleDecimal(splitNumRaw) ?? 0,
            splitRatioDenominator: parseFlexibleDecimal(splitDenRaw) ?? 0,
          }
        : {}),
      origin: editingOrig?.origin ?? (txType === 'savings_plan' ? 'savings_plan' : 'manual'),
      ...(editingOrig?.migrated ? { migrated: true } : {}),
      ...(noteRaw.trim() ? { note: noteRaw.trim() } : {}),
    };

    const validation = validateTransactionDraft(
      draftBase,
      position,
      allTxs,
      portfolioState.fxUsdToEur,
      editingTxId ?? undefined
    );
    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }

    if (
      (txType === 'buy' || txType === 'savings_plan' || txType === 'sell') &&
      draftBase.grossAmountEur <= 0
    ) {
      setFormError('Bitte einen Kurs oder EUR-Abrechnungsbetrag größer als 0 eingeben.');
      return;
    }

    let nextTxs: PortfolioTransaction[];
    if (editingOrig) {
      const updated: PortfolioTransaction = {
        ...draftBase,
        id: editingOrig.id,
        seq: editingOrig.seq,
        createdAt: editingOrig.createdAt,
        // Bearbeiten eines migrierten Anfangsbestands löscht `missingCostBasis` / `fxEstimatedOnMigration`
        missingCostBasis: false,
        fxEstimatedOnMigration: false,
      };
      nextTxs = allTxs.map((t) => (t.id === editingOrig.id ? updated : t));
    } else {
      const newTx: PortfolioTransaction = {
        ...draftBase,
        id: makeTxId(txType === 'dividend' ? 'tx-div' : 'tx'),
        seq: getNextTxSeq(allTxs, date),
        createdAt: new Date().toISOString(),
      };
      nextTxs = [...allTxs, newTx];
    }

    onApplyLedgerChange({
      transactions: nextTxs,
      toastMessage: editingOrig
        ? 'Buchung aktualisiert.'
        : `${TX_TYPE_LABELS[txType]}-Buchung gespeichert.`,
    });
    setFormOpen(false);
    resetForm('buy');
  };

  const handleDeleteTx = (tx: PortfolioTransaction) => {
    const isTransfer = Boolean(tx.linkedTransactionId);
    const removeIds = new Set<string>([tx.id]);
    if (tx.linkedTransactionId) removeIds.add(tx.linkedTransactionId);
    const nextTxs = allTxs.filter((t) => !removeIds.has(t.id));
    onApplyLedgerChange({
      transactions: nextTxs,
      toastMessage: isTransfer
        ? 'Depotübertrag beidseitig entfernt.'
        : 'Buchung entfernt.',
    });
  };

  const hasNonEurLots = summary.openLots.some((l) => l.currency !== 'EUR');

  return (
    <div className="space-y-4">
      {/* Kompakte Kennzahlen-Leiste */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
        <div className={`${SURFACE_RULE} p-3`}>
          <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
            Offener Bestand
          </span>
          <strong className="mt-0.5 block text-sm text-[#efe7dd]">
            {formatUnitsDe(summary.openUnits)} Stk.
          </strong>
          <span className="block text-[10.5px] text-[#efe7dd]/55 yc-privacy-masked">
            {summary.hasKnownCostBasis
              ? `Einstand ${formatEuroDe(summary.openCostBasisEur, 2)}`
              : 'Einstand fehlt'}
          </span>
        </div>

        <div className={`${SURFACE_RULE} p-3`}>
          <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
            {hasNonEurLots ? 'Kurs vs. Währung' : 'Offener G/V'}
          </span>
          <strong
            className={`mt-0.5 block text-sm yc-privacy-masked ${
              summary.unrealizedGainEur === null
                ? 'text-[#efe7dd]/55'
                : summary.unrealizedGainEur >= 0
                  ? STATUS_POSITIVE.text
                  : STATUS_CAUTION.text
            }`}
          >
            {summary.unrealizedGainEur !== null
              ? formatSignedEuroDe(summary.unrealizedGainEur, 2)
              : '–'}
          </strong>
          <span className="block text-[10px] text-[#efe7dd]/55 yc-privacy-masked leading-snug">
            {hasNonEurLots &&
            summary.unrealizedPriceGainEur !== null &&
            summary.unrealizedFxGainEur !== null
              ? `Kurs ${formatSignedEuroDe(summary.unrealizedPriceGainEur, 0)} · FX ${formatSignedEuroDe(summary.unrealizedFxGainEur, 0)}`
              : summary.openBuyFeesEur > 0.005
                ? `inkl. ${formatEuroDe(summary.openBuyFeesEur, 2)} Kaufgeb.`
                : 'FIFO-Einstand'}
          </span>
        </div>

        <div className={`${SURFACE_RULE} p-3`}>
          <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
            Realisiert (v. St.)
          </span>
          <strong
            className={`mt-0.5 block text-sm yc-privacy-masked ${
              summary.realizedSlices.length === 0
                ? 'text-[#efe7dd]/55'
                : summary.realizedGainPreTaxEur >= 0
                  ? STATUS_POSITIVE.text
                  : STATUS_CAUTION.text
            }`}
          >
            {summary.realizedSlices.length > 0
              ? formatSignedEuroDe(summary.realizedGainPreTaxEur, 2)
              : '0 €'}
          </strong>
          <span className="block text-[10.5px] text-[#efe7dd]/55 yc-privacy-masked">
            {summary.realizedTaxPaidEur > 0
              ? `Steuer: ${formatEuroDe(summary.realizedTaxPaidEur, 2)}`
              : `${summary.realizedSlices.length} Teilverk.`}
          </span>
        </div>

        <div className={`${SURFACE_RULE} p-3`}>
          <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
            Dividenden (Ist)
          </span>
          <strong className="mt-0.5 block text-sm text-[#6fb896] yc-privacy-masked">
            {summary.dividends.grossEur > 0
              ? formatEuroDe(summary.dividends.grossEur, 2)
              : '0 €'}
          </strong>
          <span className="block text-[10px] text-[#efe7dd]/55 yc-privacy-masked leading-snug">
            {summary.dividends.count > 0
              ? `Netto ${formatEuroDe(summary.dividends.netEur, 2)}`
              : 'noch keine gebucht'}
          </span>
        </div>
      </div>

      {/* Ehrliche Hinweise für migrierte / geschätzte Eröffnungsbestände */}
      {(summary.hasMissingCostBasisLot ||
        summary.hasEstimatedFxLot ||
        summary.hasMigratedLot) && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-[11.5px] leading-relaxed ${STATUS_HINT.box}`}
        >
          {summary.hasMissingCostBasisLot
            ? 'Eröffnungsbestand ohne bekannten Einstand übernommen — bitte über den Stift bei der Buchung ergänzen (löst in der Zeitrendite keinen Scheinverlust aus).'
            : summary.hasEstimatedFxLot
              ? 'Wechselkurs bei Bestandsübernahme eingefroren/geschätzt — für exakte Währungsaufteilung über den Stift bei der Eröffnungsbuchung jederzeit anpassbar.'
              : 'Anfangsbestand automatisch aus Altdaten übernommen (Einzelkäufe können jederzeit nachgepflegt werden).'}
        </div>
      )}

      {/* Aktive Sparplan-Vorlagen */}
      {activeSavingsPlans.length > 0 && (
        <div className={`${SURFACE_DATA} p-3.5 space-y-2`}>
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
            <Repeat className="h-3.5 w-3.5" />
            <span>Sparplan-Vorlage</span>
          </div>
          {activeSavingsPlans.map((sp) => (
            <div
              key={sp.id}
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-[#efe7dd]/80 tabular-nums">
                <strong className="text-[#efe7dd] yc-privacy-masked">
                  {formatEuroDe(sp.amountEur, 2)}
                </strong>{' '}
                ·{' '}
                {sp.cadence === 'biweekly'
                  ? '14-tägig'
                  : sp.cadence === 'quarterly'
                    ? 'vierteljährlich'
                    : 'monatlich'}{' '}
                am {sp.executionDay}.
                {sp.feeEur > 0 ? ` (Geb. ${formatEuroDe(sp.feeEur, 2)})` : ''}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetForm('savings_plan');
                    setGrossEurRaw(formatDecimalForInput(sp.amountEur, 2));
                    setFeeEurRaw(
                      sp.feeEur > 0 ? formatDecimalForInput(sp.feeEur, 2) : ''
                    );
                    const p = position.currentPrice;
                    if (typeof p === 'number' && p > 0) {
                      const fx = getFxRateToEur(
                        position.priceCurrency || 'EUR',
                        portfolioState.fxUsdToEur
                      );
                      setQuantityRaw(
                        formatDecimalForInput(sp.amountEur / (p * fx), 6)
                      );
                    }
                    setFormOpen(true);
                  }}
                  className="min-h-[32px] rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                >
                  Ausführung buchen
                </button>
                <button
                  type="button"
                  aria-label="Sparplan-Vorlage löschen"
                  onClick={() =>
                    onApplyLedgerChange({
                      transactions: allTxs,
                      savingsPlans: (portfolioState.savingsPlans ?? []).filter(
                        (x) => x.id !== sp.id
                      ),
                      toastMessage: 'Sparplan-Vorlage entfernt.',
                    })
                  }
                  className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/10 text-[#efe7dd]/55 hover:text-[#d97777] cursor-pointer bg-transparent"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Button / Aufklapp-Formular „+ Buchung erfassen“ */}
      <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            {formOpen
              ? editingTxId
                ? 'Buchung bearbeiten'
                : 'Neue Buchung erfassen'
              : 'Buchung erfassen'}
          </h4>
          <button
            type="button"
            onClick={() => {
              if (formOpen) {
                setFormOpen(false);
                resetForm('buy');
              } else {
                resetForm('buy');
                setFormOpen(true);
              }
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
          >
            {formOpen ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Abbrechen</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Buchung</span>
              </>
            )}
          </button>
        </div>

        {formOpen && (
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            {/* Buchungsart-Pills */}
            <div className="flex flex-wrap gap-1.5">
              {FORM_TYPES.map((t) => {
                const active = txType === t.id;
                const disabled = Boolean(editingTxId && t.id !== txType);
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setTxType(t.id);
                      if (t.id === 'dividend') {
                        setPriceRaw('');
                      }
                      setFormError(null);
                    }}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[11.5px] font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#f4ede3]'
                        : 'border-white/10 bg-[#111010] text-[#efe7dd]/65 hover:border-[#e0937a]/40'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="block space-y-1">
                <span className="text-[10.5px] text-[#efe7dd]/65">Datum</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                />
              </label>

              {txType === 'split' ? (
                <>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Neue Stücke (Zähler)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 4"
                      value={splitNumRaw}
                      onChange={(e) => setSplitNumRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Alte Stücke (Nenner)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 1"
                      value={splitDenRaw}
                      onChange={(e) => setSplitDenRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                </>
              ) : txType === 'transfer_out' ? (
                <>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Stückzahl (max. {formatUnitsDe(summary.openUnits)})
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 5"
                      value={quantityRaw}
                      onChange={(e) => setQuantityRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1 col-span-2 sm:col-span-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">Zieldepot</span>
                    <select
                      value={targetAccountId}
                      onChange={(e) => setTargetAccountId(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    >
                      {otherAccounts.length === 0 ? (
                        <option value="">(2. Depot anlegen)</option>
                      ) : (
                        otherAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </>
              ) : txType === 'dividend' ? (
                <>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Brutto-Dividende (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 45,00"
                      value={grossEurRaw}
                      onChange={(e) => setGrossEurRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Quellensteuer (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={withholdingTaxEurRaw}
                      onChange={(e) => setWithholdingTaxEurRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      dt. KapESt/Soli (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={taxEurRaw}
                      onChange={(e) => setTaxEurRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <div className="flex flex-col justify-end rounded-lg border border-white/10 bg-[#111010] px-2.5 py-1.5">
                    <span className="text-[10px] text-[#efe7dd]/50">Netto (€)</span>
                    <strong className="text-xs text-[#6fb896] tabular-nums yc-privacy-masked">
                      {formatEuroDe(
                        Math.max(
                          0,
                          computedGrossEur - parsedWithholding - parsedTax
                        ),
                        2
                      )}
                    </strong>
                  </div>
                </>
              ) : (
                <>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">Stückzahl</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 10"
                      value={quantityRaw}
                      onChange={(e) => setQuantityRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Kurs ({currency})
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="z. B. 120,50"
                      value={priceRaw}
                      onChange={(e) => setPriceRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">Währung</span>
                    <select
                      value={currency}
                      onChange={(e) => {
                        const c = e.target.value as PortfolioCurrency;
                        setCurrency(c);
                        setFxRaw(
                          formatDecimalForInput(
                            getFxRateToEur(c, portfolioState.fxUsdToEur),
                            4
                          )
                        );
                      }}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    >
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                      <option value="CHF">CHF</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </label>
                  {currency !== 'EUR' && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] text-[#efe7dd]/65">
                        Hist. FX (1 {currency} = €)
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={fxRaw}
                        onChange={(e) => setFxRaw(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                  )}
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      EUR-Betrag (optional)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder={
                        computedGrossEur > 0
                          ? formatDecimalForInput(computedGrossEur, 2)
                          : 'automatisch'
                      }
                      value={grossEurRaw}
                      onChange={(e) => setGrossEurRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10.5px] text-[#efe7dd]/65">
                      Ordergebühr (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={feeEurRaw}
                      onChange={(e) => setFeeEurRaw(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  {txType === 'sell' && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] text-[#efe7dd]/65">
                        Gezahlte Steuer (€)
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="optional"
                        value={taxEurRaw}
                        onChange={(e) => setTaxEurRaw(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                  )}
                </>
              )}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[10.5px] text-[#efe7dd]/65">
                Notiz (optional)
              </span>
              <input
                type="text"
                placeholder="z. B. Bankabrechnung Nr. …"
                value={noteRaw}
                onChange={(e) => setNoteRaw(e.target.value)}
                className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0e0c0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>

            {/* Live-FIFO-Vorschau beim Verkauf */}
            {sellPreview && (
              <div
                className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed tabular-nums ${
                  sellPreview.oversell ? STATUS_CAUTION.box : STATUS_POSITIVE.box
                }`}
              >
                {sellPreview.oversell ? (
                  <span>
                    Überverkauf: {formatUnitsDe(sellPreview.oversellQty)} Stk. zu
                    viel — bitte Stückzahl reduzieren.
                  </span>
                ) : (
                  <span>
                    FIFO-Vorschau ({sellPreview.slices.length}{' '}
                    {sellPreview.slices.length === 1 ? 'Tranche' : 'Tranchen'}):
                    Realisierter G/V (v. St.){' '}
                    <strong className="yc-privacy-masked">
                      {formatSignedEuroDe(sellPreview.gainEur, 2)}
                    </strong>
                    {taxProfile.isSection23
                      ? sellPreview.slices.some((s) => s.isTaxFreeSection23)
                        ? ' · inkl. § 23 EStG > 1 J. steuerfrei'
                        : ' · § 23 EStG (≤ 1 J.)'
                      : sellPreview.modelTax > 0.05
                        ? ` · Modell-Steuer ca. ${formatEuroDe(sellPreview.modelTax, 2)}`
                        : ''}
                  </span>
                )}
              </div>
            )}

            {txType === 'split' && (
              <p className="text-[11px] text-[#efe7dd]/60 leading-relaxed">
                Skaliert Stückzahlen und Einstandskurse aller offenen Tranchen zu
                diesem Datum (0&nbsp;€ Scheingewinn). Bei manuellen Kursen ggf.
                anschließend den aktuellen Stückkurs anpassen (z.&nbsp;B. Kurs ÷ 2).
              </p>
            )}

            {txType === 'transfer_out' && (
              <p className="text-[11px] text-[#efe7dd]/60 leading-relaxed">
                Überträgt die ältesten offenen FIFO-Tranchen inkl. ursprünglichem
                Kaufdatum und anteiligen Kaufnebenkosten ins Zieldepot (0&nbsp;€
                realisierter Gewinn).
              </p>
            )}

            {formError && (
              <p className={`text-xs font-medium ${STATUS_CAUTION.text}`}>
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
            >
              <span>
                {editingTxId ? 'Änderung speichern' : 'Buchung speichern'}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Offene FIFO-Tranchen */}
      {summary.openLots.length > 0 && (
        <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-2.5`}>
          <h4 className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            <span>Offene FIFO-Tranchen ({summary.openLots.length})</span>
            <span className="font-normal normal-case tracking-normal text-[#efe7dd]/50">
              älteste zuerst
            </span>
          </h4>
          <div className="divide-y divide-white/[0.06] text-xs tabular-nums">
            {summary.openLots.map((lot) => {
              const days = calcHoldingDays(lot.purchaseDate, todayIso);
              const over1Y = isHeldOverOneYear(lot.purchaseDate, todayIso);
              const s23Info = taxProfile.isSection23
                ? calcSection23HoldingInfo(lot.purchaseDate, todayIso)
                : null;
              const unitNowEur =
                summary.openUnits > 0
                  ? summary.marketValueEur / summary.openUnits
                  : 0;
              const lotMv = lot.remainingQty * unitNowEur;
              const lotCost = lot.openGrossCostEur + lot.openBuyFeeEur;
              const lotGain = !lot.missingCostBasis ? lotMv - lotCost : null;
              return (
                <div
                  key={lot.lotId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#efe7dd]">
                        {formatIsoDateDe(lot.purchaseDate)}
                      </span>
                      <span className="text-[#efe7dd]/65">
                        {formatUnitsDe(lot.remainingQty)} Stk.
                      </span>
                      {taxProfile.isSection23 && s23Info && (
                        <span
                          className={`rounded-full border px-1.5 py-0.2 text-[9.5px] font-semibold ${
                            over1Y ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                          }`}
                        >
                          {over1Y
                            ? '> 1 J. · steuerfrei (§ 23 EStG)'
                            : `≤ 1 J. · noch ${s23Info.daysRemaining} ${
                                s23Info.daysRemaining === 1 ? 'Tag' : 'Tage'
                              }`}
                        </span>
                      )}
                      {lot.transferredFromAccountId && (
                        <span className="rounded-full border border-white/15 px-1.5 py-0.2 text-[9.5px] text-[#efe7dd]/65">
                          Übertragen
                        </span>
                      )}
                      {lot.migrated && (
                        <span className="rounded-full border border-white/15 px-1.5 py-0.2 text-[9.5px] text-[#efe7dd]/55">
                          {taxProfile.isSection23 ? 'Kaufdatum prüfen' : 'Übernahme'}
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-[#efe7dd]/50 yc-privacy-masked">
                      {lot.missingCostBasis
                        ? 'Einstand fehlt'
                        : `Einstand ${formatEuroDe(lotCost, 2)} (${formatEuroDe(lot.unitCostEur, 2)}/Stk.)${
                            lot.openBuyFeeEur > 0.005
                              ? ` · inkl. ${formatEuroDe(lot.openBuyFeeEur, 2)} Geb.`
                              : ''
                          }`}{' '}
                      · {days} Tage
                    </p>
                  </div>
                  <div className="text-right yc-privacy-masked">
                    <strong
                      className={`block ${
                        lotGain === null
                          ? 'text-[#efe7dd]/45'
                          : lotGain >= 0
                            ? STATUS_POSITIVE.text
                            : STATUS_CAUTION.text
                      }`}
                    >
                      {lotGain !== null ? formatSignedEuroDe(lotGain, 2) : '–'}
                    </strong>
                    <span className="block text-[10px] text-[#efe7dd]/45">
                      Wert {formatEuroDe(lotMv, 2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronologische Buchungshistorie */}
      <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-2.5`}>
        <h4 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
          <Calendar className="h-3.5 w-3.5" />
          <span>Buchungsverlauf ({posTxs.length})</span>
        </h4>
        {posTxs.length === 0 ? (
          <p className="text-xs text-[#efe7dd]/55">
            Noch keine Einzelbuchungen hinterlegt.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06] text-xs tabular-nums">
            {posTxs.map((tx) => {
              const isTransfer =
                tx.type === 'transfer_in' || tx.type === 'transfer_out';
              const isSplit = tx.type === 'split';
              const counterparty = tx.counterpartyAccountId
                ? accountNameById.get(tx.counterpartyAccountId) ?? 'Anderes Depot'
                : null;
              return (
                <div
                  key={tx.id}
                  className="flex items-start justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          tx.type === 'sell'
                            ? STATUS_CAUTION.pill
                            : tx.type === 'dividend'
                              ? STATUS_POSITIVE.pill
                              : 'border-white/15 bg-[#111010] text-[#efe7dd]/80'
                        }`}
                      >
                        {isTransfer && <ArrowLeftRight className="h-2.5 w-2.5" />}
                        {isSplit && <Scissors className="h-2.5 w-2.5" />}
                        <span>{TX_TYPE_LABELS[tx.type]}</span>
                      </span>
                      <span className="font-medium text-[#efe7dd]">
                        {formatIsoDateDe(tx.date)}
                      </span>
                      {tx.migrated && (
                        <span className="text-[10px] text-[#efe7dd]/45">
                          (Migration)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#efe7dd]/65 yc-privacy-masked">
                      {isSplit
                        ? `Verhältnis ${tx.splitRatioNumerator}:${tx.splitRatioDenominator}`
                        : isTransfer
                          ? `${formatUnitsDe(tx.quantity)} Stk. ${
                              tx.type === 'transfer_out' ? 'nach' : 'von'
                            } ${counterparty}`
                          : tx.type === 'dividend'
                            ? `Brutto ${formatEuroDe(tx.grossAmountEur, 2)}${
                                (tx.withholdingTaxEur ?? 0) > 0
                                  ? ` · QSt ${formatEuroDe(tx.withholdingTaxEur!, 2)}`
                                  : ''
                              }${
                                tx.taxEur > 0
                                  ? ` · KapESt ${formatEuroDe(tx.taxEur, 2)}`
                                  : ''
                              }`
                            : tx.missingCostBasis
                              ? `${formatUnitsDe(tx.quantity)} Stk. · Einstand fehlt`
                              : `${formatUnitsDe(tx.quantity)} Stk. · ${formatEuroDe(
                                  tx.grossAmountEur,
                                  2
                                )}${
                                  tx.feeEur > 0
                                    ? ` · Geb. ${formatEuroDe(tx.feeEur, 2)}`
                                    : ''
                                }`}
                    </p>
                    {tx.note && (
                      <p className="text-[10px] text-[#efe7dd]/45 italic">
                        {tx.note}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!isTransfer && (
                      <button
                        type="button"
                        aria-label="Buchung bearbeiten"
                        onClick={() => openEditTx(tx)}
                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 bg-[#141211] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#e0937a] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={
                        isTransfer
                          ? 'Depotübertrag beidseitig löschen'
                          : 'Buchung löschen'
                      }
                      title={
                        isTransfer
                          ? 'Löscht Ausgangs- & Eingangsbuchung atomar'
                          : 'Buchung löschen'
                      }
                      onClick={() => handleDeleteTx(tx)}
                      className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 bg-[#141211] text-[#efe7dd]/60 hover:border-[#d97777]/45 hover:text-[#d97777] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-[10.5px] leading-relaxed text-[#efe7dd]/45">
        Modellrechnung — keine Steuerberatung. Alle Kennzahlen (Rendite, IZF,
        TTWROR) laufen einheitlich vor Steuern inkl. Brutto-Dividenden und nach
        Ordergebühren.
      </p>
    </div>
  );
};
