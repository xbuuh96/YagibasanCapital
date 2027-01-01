import React, { useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { createCsvBlob } from '../utils/mobileExport';
import { SURFACE_LEDGER, STATUS_HINT } from './dashboardTheme';
import { formatEuro, formatPercent } from './LebensplanParts';
import {
  buildExportFileBaseName,
  exportTilgungsplanXlsx,
  triggerBlobDownload,
} from './exports';

export interface AmortizationRow {
  year: number;
  calendarYear: number;
  ratePct: number;
  monthlyRate: number;
  interestYear: number;
  principalYear: number;
  extraYear: number;
  endDebt: number;
  isRateReset: boolean;
}

export interface AmortizationScheduleCardProps {
  rows: AmortizationRow[];
  horizonYears: number;
  initialLoan: number;
  totalInterestPaid: number;
  fixedYears: number;
  loanType: 'fullPayoff' | 'constant';
  ownerName?: string;
}

export const AmortizationScheduleCard: React.FC<AmortizationScheduleCardProps> = ({
  rows,
  horizonYears,
  initialLoan,
  totalInterestPaid,
  fixedYears,
  loanType,
  ownerName,
}) => {
  const [open, setOpen] = useState<boolean>(false);
  const [isExportingXlsx, setIsExportingXlsx] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExportXlsx = async () => {
    if (isExportingXlsx) return;
    setExportError(null);
    setIsExportingXlsx(true);
    try {
      await exportTilgungsplanXlsx({
        ownerName,
        rows,
        horizonYears,
        initialLoan,
        totalInterestPaidModel: totalInterestPaid,
        fixedYears,
        loanType,
      });
    } catch (err) {
      console.error('[Excel-Export] Tilgungsplan fehlgeschlagen:', err);
      setExportError('Excel konnte nicht erstellt werden.');
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Jahr',
      'Kalenderjahr',
      'Zinssatz (%)',
      'Rate / Mt. (€)',
      'Zinsen / J. (€)',
      'Tilgung / J. (€)',
      'Sondertilgung / J. (€)',
      'Restschuld Ende J. (€)',
    ];
    const fmtNum = (n: number) => Math.round(n).toString().replace('.', ',');
    const lines = [
      header.join(';'),
      ...rows.map((r) =>
        [
          r.year,
          r.calendarYear,
          r.ratePct.toFixed(2).replace('.', ','),
          fmtNum(r.monthlyRate),
          fmtNum(r.interestYear),
          fmtNum(r.principalYear),
          fmtNum(r.extraYear),
          fmtNum(r.endDebt),
        ].join(';')
      ),
    ];
    const csv = '\uFEFF' + lines.join('\r\n');
    const blob = createCsvBlob(csv);
    triggerBlobDownload(
      blob,
      `${buildExportFileBaseName('Tilgungsplan', ownerName)}.csv`
    );
  };

  if (initialLoan <= 0 || rows.length === 0) return null;

  const endDebtFinal = Math.round(rows[rows.length - 1]?.endDebt ?? 0);
  const sumInterestRounded = rows.reduce((s, r) => s + Math.round(r.interestYear), 0);
  const sumPrincipalRounded = rows.reduce((s, r) => s + Math.round(r.principalYear), 0);
  const sumExtraRounded = rows.reduce((s, r) => s + Math.round(r.extraYear), 0);
  const interestRoundingDiff = sumInterestRounded - Math.round(totalInterestPaid);

  return (
    <div className={`wb-print-bg-soft ${SURFACE_LEDGER} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex min-h-[44px] items-center gap-2 text-left text-xs font-semibold text-[#efe7dd] hover:text-[#f3c1ae] transition cursor-pointer"
        >
          <ChevronDown
            className={`h-4 w-4 text-[#e0937a] transition-transform ${open ? 'rotate-180' : ''}`}
          />
          <span>
            Tilgungsplan {open ? 'ausblenden' : 'anzeigen'} (J1–J{horizonYears})
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto text-[10.5px] tabular-nums">
          <span className="text-[#efe7dd]/60 hidden sm:inline">
            Gesamtzinsen: <strong className="text-[#c96a61]">{formatEuro(totalInterestPaid)}</strong>
            {endDebtFinal > 10 && (
              <>
                {' · '}Restschuld J{horizonYears}:{' '}
                <strong className="text-[#efe7dd]">{formatEuro(endDebtFinal)}</strong>
              </>
            )}
          </span>

          <div className="wb-no-print grid grid-cols-2 gap-1.5 sm:gap-2 w-full lg:w-auto lg:flex lg:flex-wrap lg:items-center">
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={isExportingXlsx}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-1.5 sm:px-3.5 text-[10px] sm:text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/70 hover:bg-[#e0937a]/[0.22] transition cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
            >
              {isExportingXlsx ? (
                <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
              )}
              <span>{isExportingXlsx ? 'Excel wird erstellt …' : 'Tilgungsplan (.xlsx)'}</span>
            </button>
            {exportError && (
              <span className="col-span-2 text-[10.5px] text-[#e07a70]">{exportError}</span>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-white/15 bg-[#111] px-1.5 sm:px-3 text-[10px] sm:text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#f3c1ae] transition cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
              <span>Rohdaten CSV</span>
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/[0.08]">
          {fixedYears > 0 && fixedYears < horizonYears && (
            <p className={`px-4 py-2 text-[10.5px] border-b border-white/[0.06] ${STATUS_HINT.text}`}>
              Ab Jahr {fixedYears + 1} endet die Zinsbindung ({loanType === 'constant' ? 'Rate wird konstant gehalten — Restschuld bleibt am Ende offen' : `Rate wird auf Volltilgung bis J${horizonYears} neu berechnet`}).
            </p>
          )}
          {/* Mobil (< md): Kompakte Jahres-Kartenliste ohne horizontales Scrollen */}
          <div className="md:hidden divide-y divide-white/[0.06] tabular-nums">
            {rows.map((r) => (
              <div
                key={r.year}
                className={`px-3.5 py-2.5 space-y-1 ${
                  r.isRateReset ? 'bg-[#d8a47f]/[0.09]' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#efe7dd]">
                    J{r.year}{' '}
                    <span className="font-normal text-[#efe7dd]/50">({r.calendarYear})</span>
                    {r.isRateReset && (
                      <span className={`ml-1.5 text-[9.5px] font-semibold ${STATUS_HINT.text}`}>
                        Anschluss
                      </span>
                    )}
                  </span>
                  <span className="text-[12.5px] font-bold text-[#efe7dd] whitespace-nowrap">
                    {formatEuro(r.endDebt)}
                  </span>
                </div>
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#efe7dd]/65">
                  <span>Zins {formatPercent(r.ratePct, 2, 2)}</span>
                  <span className={r.isRateReset ? STATUS_HINT.text : 'text-[#efe7dd]/80'}>
                    Rate {formatEuro(r.monthlyRate)}/Mt.
                  </span>
                  <span className="text-[#c96a61]/90">Zinsen {formatEuro(r.interestYear)}</span>
                  <span className="text-[#7ab093]">Tilg. {formatEuro(r.principalYear)}</span>
                  {r.extraYear > 0 && (
                    <span className="text-[#e0937a]">Sonder {formatEuro(r.extraYear)}</span>
                  )}
                </p>
              </div>
            ))}
            <div className="border-t-2 border-[#e0937a]/35 bg-[#0e0c0c] px-3.5 py-3 space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12px] font-semibold text-[#efe7dd]">
                <span>Summe J1–J{horizonYears}</span>
                <span className="whitespace-nowrap">{formatEuro(endDebtFinal)} Restschuld</span>
              </div>
              <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px]">
                <span className="text-[#c96a61]">Zinsen {formatEuro(sumInterestRounded)}</span>
                <span className="text-[#7ab093]">Tilgung {formatEuro(sumPrincipalRounded)}</span>
                {sumExtraRounded > 0 && (
                  <span className="text-[#efe7dd]/75">Sonder {formatEuro(sumExtraRounded)}</span>
                )}
              </p>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[11px] tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0b0a0a]/90 text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  <th className="py-2.5 px-3 font-semibold">Jahr</th>
                  <th className="py-2.5 px-3 font-semibold">Zinssatz</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rate / Mt.</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Zinsen / J.</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Tilgung / J.</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Sondertilg.</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Restschuld</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr
                    key={r.year}
                    className={
                      r.isRateReset
                        ? 'bg-[#d8a47f]/[0.09] text-[#efe7dd]'
                        : 'hover:bg-white/[0.02] text-[#efe7dd]/80'
                    }
                  >
                    <td className="py-2 px-3 whitespace-nowrap font-medium">
                      J{r.year}{' '}
                      <span className="text-[#efe7dd]/45 font-normal">({r.calendarYear})</span>
                      {r.isRateReset && (
                        <span className={`ml-1.5 text-[9.5px] font-semibold ${STATUS_HINT.text}`}>
                          Anschluss
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {formatPercent(r.ratePct, 2, 2)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right whitespace-nowrap font-semibold ${
                        r.isRateReset ? STATUS_HINT.text : 'text-[#efe7dd]'
                      }`}
                    >
                      {formatEuro(r.monthlyRate)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap text-[#c96a61]/90">
                      {formatEuro(r.interestYear)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap text-[#7ab093]">
                      {formatEuro(r.principalYear)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap text-[#efe7dd]/55">
                      {r.extraYear > 0 ? formatEuro(r.extraYear) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap font-medium text-[#efe7dd]">
                      {formatEuro(r.endDebt)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#e0937a]/35 bg-[#0e0c0c] font-semibold text-[#efe7dd]">
                  <td className="py-2.5 px-3 whitespace-nowrap" colSpan={3}>
                    Summe J1–J{horizonYears} (gerundete Jahreswerte)
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap text-[#c96a61]">
                    {formatEuro(sumInterestRounded)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap text-[#7ab093]">
                    {formatEuro(sumPrincipalRounded)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap text-[#efe7dd]/70">
                    {sumExtraRounded > 0 ? formatEuro(sumExtraRounded) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap text-[#efe7dd]">
                    {formatEuro(endDebtFinal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {interestRoundingDiff !== 0 && (
            <p className="px-4 py-2 text-[10.5px] text-[#efe7dd]/55 border-t border-white/[0.06] tabular-nums">
              Rundungshinweis: Das centgenaue Monats-Modell ergibt Gesamtzinsen von{' '}
              <strong className="text-[#efe7dd]/80">{formatEuro(totalInterestPaid)}</strong> (Differenz zur
              Summe der ganzzahlig gerundeten Jahreszeilen:{' '}
              {interestRoundingDiff > 0 ? `+${interestRoundingDiff}` : `\u2212${Math.abs(interestRoundingDiff)}`}{'\u00a0'}€).
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default AmortizationScheduleCard;
