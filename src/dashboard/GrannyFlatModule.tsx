import React from 'react';
import { Home, ChevronDown } from 'lucide-react';
import { SURFACE_TOOL, STATUS_POSITIVE, STATUS_CAUTION, STATUS_HINT } from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import { clamp, formatEuro, formatPercent } from './LebensplanParts';

export interface GrannyFlatInput {
  enabled: boolean;
  elwAreaSqm: number;
  totalAreaSqm: number;
  monthlyRent: number;
  vacancyPct: number;
  buildingSharePct: number;
  afaPct: number;
  personalTaxPct: number;
  purchasePrice: number;
  annualInterestY1: number;
  annualMaintenanceY1: number;
}

export interface GrannyFlatResult {
  rentSharePct: number;
  grossRentAnnual: number;
  netRentMonthly: number;
  netRentAnnual: number;
  deductibleInterestY1: number;
  deductibleAfaAnnual: number;
  deductibleMaintY1: number;
  totalDeductibleY1: number;
  taxableRentalIncomeY1: number;
  taxEffectAnnual: number; // > 0 Steuerersparnis, < 0 Nachzahlung
  netMonthlyContribution: number;
}

export const computeGrannyFlatImpact = (input: GrannyFlatInput): GrannyFlatResult => {
  if (!input.enabled || input.totalAreaSqm <= 0 || input.elwAreaSqm <= 0) {
    return {
      rentSharePct: 0,
      grossRentAnnual: 0,
      netRentMonthly: 0,
      netRentAnnual: 0,
      deductibleInterestY1: 0,
      deductibleAfaAnnual: 0,
      deductibleMaintY1: 0,
      totalDeductibleY1: 0,
      taxableRentalIncomeY1: 0,
      taxEffectAnnual: 0,
      netMonthlyContribution: 0,
    };
  }

  const rentShare = clamp(input.elwAreaSqm / input.totalAreaSqm, 0, 0.9);
  const rentSharePct = rentShare * 100;
  const grossRentAnnual = Math.max(0, input.monthlyRent) * 12;
  const vacancyFactor = 1 - clamp(input.vacancyPct, 0, 40) / 100;
  const netRentAnnual = grossRentAnnual * vacancyFactor;
  const netRentMonthly = netRentAnnual / 12;

  const deductibleInterestY1 = Math.max(0, input.annualInterestY1) * rentShare;
  const buildingBasis =
    Math.max(0, input.purchasePrice) *
    (clamp(input.buildingSharePct, 20, 95) / 100) *
    rentShare;
  const deductibleAfaAnnual = buildingBasis * (clamp(input.afaPct, 0, 10) / 100);
  const deductibleMaintY1 = Math.max(0, input.annualMaintenanceY1) * rentShare;
  const totalDeductibleY1 =
    deductibleInterestY1 + deductibleAfaAnnual + deductibleMaintY1;

  const taxableRentalIncomeY1 = netRentAnnual - totalDeductibleY1;
  const taxRate = clamp(input.personalTaxPct, 0, 45) / 100;
  // Verlust senkt Einkommensteuer (+Ersparnis), Gewinn löst Steuerzahlung (−) aus
  const taxEffectAnnual = -taxableRentalIncomeY1 * taxRate;
  const netMonthlyContribution = netRentMonthly + taxEffectAnnual / 12;

  return {
    rentSharePct,
    grossRentAnnual,
    netRentMonthly,
    netRentAnnual,
    deductibleInterestY1,
    deductibleAfaAnnual,
    deductibleMaintY1,
    totalDeductibleY1,
    taxableRentalIncomeY1,
    taxEffectAnnual,
    netMonthlyContribution,
  };
};

const AFA_OPTIONS = [
  { value: 2.0, label: '2,0 % (Baujahr 1925–2022)' },
  { value: 2.5, label: '2,5 % (Baujahr vor 1925)' },
  { value: 3.0, label: '3,0 % (Neubau ab 2023)' },
  { value: 5.0, label: '5,0 % degressiv (10/2023–09/2029)' },
] as const;

export interface GrannyFlatModuleProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
  elwAreaSqm: number;
  totalAreaSqm: number;
  monthlyRent: number;
  vacancyPct: number;
  buildingSharePct: number;
  afaPct: number;
  personalTaxPct: number;
  result: GrannyFlatResult;
  onChange: (patch: {
    rvbElwAreaSqm?: number;
    rvbElwTotalAreaSqm?: number;
    rvbElwRentMonthly?: number;
    rvbElwVacancyPct?: number;
    rvbElwBuildingSharePct?: number;
    rvbElwAfaPct?: number;
    rvbElwPersonalTaxPct?: number;
  }) => void;
}

export const GrannyFlatModule: React.FC<GrannyFlatModuleProps> = ({
  enabled,
  onToggle,
  elwAreaSqm,
  totalAreaSqm,
  monthlyRent,
  vacancyPct,
  buildingSharePct,
  afaPct,
  personalTaxPct,
  result,
  onChange,
}) => {
  return (
    <div
      className={`rounded-xl border transition ${
        enabled ? `${SURFACE_TOOL} p-4 sm:p-5 space-y-4` : 'border-white/[0.08] bg-[#0e0c0c]/75 p-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => onToggle(!enabled)}
            className="inline-flex min-h-[40px] items-center gap-2.5 text-left cursor-pointer"
          >
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                enabled
                  ? 'border-[#e0937a] bg-[#e0937a]/25'
                  : 'border-white/20 bg-[#181818]'
              }`}
            >
              <span
                className={`h-3.5 w-3.5 rounded-full transition-transform ${
                  enabled ? 'translate-x-4 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                }`}
              />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-[#efe7dd]">
              <Home className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Einliegerwohnung / Teil-Vermietung mitrechnen</span>
            </span>
          </button>
          <InfoTooltip
            title="Einliegerwohnung (§ 21 EStG)"
            text="Vermietest du einen Teil des Hauses dauerhaft, fließen Mieteinnahmen + steuerliche Absetzungen (anteilige Zinsen, AfA & Instandhaltung) direkt in deine Rate, den Leistbarkeits-Check und die Vermögenskurve ein."
          />
        </div>

        {enabled && (
          <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${STATUS_POSITIVE.pill}`}>
            +{formatEuro(result.netMonthlyContribution)} / Mt. Beitrag
          </span>
        )}
      </div>

      {enabled && (
        <div className="space-y-4 border-t border-white/[0.07] pt-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">Gesamtfläche (m²)</span>
              <input
                type="number"
                min={50}
                max={600}
                step={5}
                value={totalAreaSqm}
                onChange={(e) =>
                  onChange({ rvbElwTotalAreaSqm: clamp(Math.round(Number(e.target.value) || 180), 50, 600) })
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>

            <label className="block">
              <span className="flex items-center justify-between gap-1 text-[10.5px] text-[#efe7dd]/70">
                <span className="truncate">ELW-Fläche (m²)</span>
                <span className="text-[#e0937a] tabular-nums whitespace-nowrap shrink-0">
                  {formatPercent(result.rentSharePct, 1, 1)}
                </span>
              </span>
              <input
                type="number"
                min={15}
                max={Math.max(20, totalAreaSqm - 15)}
                step={5}
                value={elwAreaSqm}
                onChange={(e) =>
                  onChange({
                    rvbElwAreaSqm: clamp(
                      Math.round(Number(e.target.value) || 55),
                      15,
                      Math.max(20, totalAreaSqm - 15)
                    ),
                  })
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>

            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">Kaltmiete ELW (€/Mt.)</span>
              <input
                type="number"
                min={100}
                max={5000}
                step={25}
                value={monthlyRent}
                onChange={(e) =>
                  onChange({ rvbElwRentMonthly: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>

            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">Leerstand / Ausfall (%)</span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={vacancyPct}
                onChange={(e) =>
                  onChange({ rvbElwVacancyPct: clamp(Number(e.target.value) || 0, 0, 30) })
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs">
            <label className="block sm:col-span-3">
              <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                <span>Gebäudeanteil (%)</span>
                <InfoTooltip
                  title="Gebäudeanteil am Kaufpreis"
                  text="Nur der Gebäudeanteil — nicht das Grundstück — darf steuerlich abgeschrieben werden."
                />
              </span>
              <input
                type="number"
                min={20}
                max={95}
                step={5}
                value={buildingSharePct}
                onChange={(e) =>
                  onChange({
                    rvbElwBuildingSharePct: clamp(Number(e.target.value) || 75, 20, 95),
                  })
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>

            <div className="block sm:col-span-5 min-w-0">
              <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">AfA-Satz (Gebäude-Abschreibung)</span>
              <QuietSelect
                ariaLabel="AfA-Satz (Gebäude-Abschreibung)"
                sheetTitle="AfA-Satz"
                value={String(afaPct)}
                onChange={(val) => onChange({ rvbElwAfaPct: Number(val) || 2.0 })}
                options={AFA_OPTIONS.map((opt) => ({
                  value: String(opt.value),
                  label: opt.label,
                }))}
                triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[#efe7dd]/70">Grenzsteuersatz</span>
                <strong className="text-[#e0937a] tabular-nums">{personalTaxPct} %</strong>
              </div>
              <input
                type="range"
                min={14}
                max={45}
                step={1}
                value={personalTaxPct}
                onChange={(e) => onChange({ rvbElwPersonalTaxPct: Number(e.target.value) })}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    ((personalTaxPct - 14) / 31) * 100
                  }%, #262321 ${((personalTaxPct - 14) / 31) * 100}%, #262321 100%)`,
                }}
              />
            </div>
          </div>

          {/* Kompakte Jahres- & Monats-Wirkung */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl border border-white/[0.07] bg-[#0b0a0a]/85 p-3.5 text-[11px] tabular-nums">
            <div>
              <span className="block text-[10px] text-[#efe7dd]/50">
                Netto-Kaltmiete (nach Leerstand)
              </span>
              <strong className="text-[#efe7dd]">
                {formatEuro(result.netRentAnnual)} / J.
              </strong>
              <span className="block text-[9.5px] text-[#efe7dd]/45">
                {formatEuro(result.netRentMonthly)} / Mt.
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#efe7dd]/50">
                Steuerlich absetzbar / J.
              </span>
              <strong className="text-[#efe7dd]">
                {formatEuro(result.totalDeductibleY1)}
              </strong>
              <span className="block text-[9.5px] text-[#efe7dd]/45 leading-snug">
                {formatEuro(result.deductibleInterestY1)} Zins + {formatEuro(result.deductibleAfaAnnual)} AfA + {formatEuro(result.deductibleMaintY1)} Inst.
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#efe7dd]/50">
                Steuer-Effekt / J. (Jahr 1)
              </span>
              <strong
                className={
                  result.taxEffectAnnual >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                }
              >
                {result.taxEffectAnnual >= 0 ? '+' : '−'}
                {formatEuro(Math.abs(result.taxEffectAnnual))}
              </strong>
              <span className="block text-[9.5px] text-[#efe7dd]/45">
                {result.taxEffectAnnual >= 0 ? 'Steuerersparnis' : 'Steuernachzahlung'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#e0937a]">
                Eff. Monats-Beitrag ELW
              </span>
              <strong className="text-sm text-[#f3c1ae]">
                +{formatEuro(result.netMonthlyContribution)} / Mt.
              </strong>
              <span className="block text-[9.5px] text-[#efe7dd]/45">
                Anteil: {formatPercent(result.rentSharePct, 1, 1)}
              </span>
            </div>
          </div>

          <p className={`rounded-lg border px-3 py-2 text-[10.5px] leading-relaxed ${STATUS_HINT.box}`}>
            <strong>Tipp für die Bankfinanzierung:</strong> Trenne das Darlehen in einen selbstgenutzten und einen vermieteten Teil — so erkennt das Finanzamt die Schuldzinsen für die Einliegerwohnung eindeutig an. Keine Steuerberatung!
          </p>
        </div>
      )}
    </div>
  );
};
