import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Home,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_LEDGER,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { makeOwnedPropertyId } from './realEstateSync';
import type {
  ImmoSyncConflictItem,
  OwnedRealEstateProperty,
} from './realEstateSync';

export interface RealEstateOwnedSyncCardProps {
  properties: readonly OwnedRealEstateProperty[];
  onChangeProperties: (next: OwnedRealEstateProperty[]) => void;
  syncEnabled: boolean;
  onToggleSync: () => void;
  conflicts: readonly ImmoSyncConflictItem[];
  pausedByConflict: boolean;
  onResolveReplaceConflicts: () => void;
  onResolvePauseSync: () => void;
  onNavigateToFundament?: () => void;
  /** Optionale Vorbelegung aus dem aktiven Eigenheim-Rechner (nur per explizitem Klick!). */
  eigenheimDraft?: {
    marketValueEuro: number;
    remainingDebtEuro: number;
    appreciationPct: number;
    debtInterestPct: number;
  };
  /** Optionale Vorbelegung aus dem Kapitalanlage-Rechner (nur per explizitem Klick!). */
  btlDraft?: {
    marketValueEuro: number;
    remainingDebtEuro: number;
    appreciationPct: number;
    debtInterestPct: number;
  };
}

const fmtInt = (v: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(v) ? v : 0)
  );

const fmtEuro = (v: number): string => {
  const r = Math.round(Number.isFinite(v) ? v : 0);
  return r < 0 ? `\u2212${fmtInt(Math.abs(r))}\u00a0€` : `${fmtInt(r)}\u00a0€`;
};

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const RealEstateOwnedSyncCard: React.FC<RealEstateOwnedSyncCardProps> = ({
  properties,
  onChangeProperties,
  syncEnabled,
  onToggleSync,
  conflicts,
  pausedByConflict,
  onResolveReplaceConflicts,
  onResolvePauseSync,
  onNavigateToFundament,
  eigenheimDraft,
  btlDraft,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(
    properties.length > 0 || syncEnabled || pausedByConflict
  );

  const totalValue = properties.reduce(
    (s, p) => s + Math.max(0, Math.round(p.marketValueEuro || 0)),
    0
  );
  const totalDebt = properties.reduce(
    (s, p) => s + Math.max(0, Math.round(p.remainingDebtEuro || 0)),
    0
  );
  const totalEquity = totalValue - totalDebt;

  const statusTone = pausedByConflict
    ? STATUS_CAUTION
    : syncEnabled && properties.length > 0
      ? STATUS_POSITIVE
      : STATUS_HINT;

  const statusLabel = pausedByConflict
    ? 'Pausiert (Konflikt)'
    : syncEnabled && properties.length > 0
      ? 'Aktiv → 01 Fundament'
      : syncEnabled
        ? 'Bereit (keine Immobilie)'
        : 'Aus';

  const handleAddProperty = (draft?: {
    name?: string;
    marketValueEuro?: number;
    remainingDebtEuro?: number;
    appreciationPct?: number;
    debtInterestPct?: number;
  }) => {
    const next: OwnedRealEstateProperty = {
      id: makeOwnedPropertyId(),
      name: draft?.name ?? `Immobilie ${properties.length + 1}`,
      marketValueEuro: Math.max(0, Math.round(draft?.marketValueEuro ?? 300_000)),
      remainingDebtEuro: Math.max(0, Math.round(draft?.remainingDebtEuro ?? 220_000)),
      appreciationPct:
        Math.round(clamp(draft?.appreciationPct ?? 1.5, -20, 25) * 100) / 100,
      debtInterestPct:
        Math.round(clamp(draft?.debtInterestPct ?? 3.5, 0, 25) * 100) / 100,
    };
    onChangeProperties([...properties, next]);
    setIsOpen(true);
  };

  const handleUpdateProperty = (
    id: string,
    patch: Partial<OwnedRealEstateProperty>
  ) => {
    onChangeProperties(
      properties.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleRemoveProperty = (id: string) => {
    onChangeProperties(properties.filter((p) => p.id !== id));
  };

  return (
    <div
      id="immo-owned-sync-card"
      className={`wb-no-print wb-card ${SURFACE_CONTROL} overflow-hidden`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex min-h-[56px] w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 text-left transition cursor-pointer hover:bg-white/[0.02] ${
          isOpen ? 'border-b border-white/[0.08]' : ''
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]">
            <Home className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[#efe7dd] leading-snug">
                Bestandsimmobilie → 01 Fundament
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${statusTone.pill}`}
              >
                {statusLabel}
              </span>
            </div>
            <p className="text-[11px] text-[#efe7dd]/60 tabular-nums leading-snug">
              {properties.length === 0 ? (
                'Unabhängig von den Planungsrechnern — nur eigene Immobilien im Bestand werden synchronisiert.'
              ) : (
                <>
                  {properties.length}{' '}
                  {properties.length === 1 ? 'Objekt' : 'Objekte'} · Wert{' '}
                  <span className="yc-privacy-masked">{fmtEuro(totalValue)}</span>{' '}
                  · Restschuld{' '}
                  <span className="yc-privacy-masked">{fmtEuro(totalDebt)}</span>{' '}
                  · EK{' '}
                  <span className="yc-privacy-masked text-[#e0937a]">
                    {fmtEuro(totalEquity)}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
            isOpen ? 'rotate-180 text-[#e0937a]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Kopfzeile mit Sync-Toggle & + Immobilie */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-[#efe7dd]/75">
              <span>
                Übernimmt <strong>Verkehrswert</strong> als{' '}
                <em>Immobilie / Sachwert</em> und <strong>Restschuld</strong>{' '}
                als <em>Verbindlichkeit</em> — niemals als Einzelaktie.
              </span>
              <InfoTooltip
                title="Doppelzählungs-Schutz"
                text="Die Planungsrechner „Mieten vs. Kaufen“ und „Kapitalanlage“ fließen niemals automatisch ins Vermögen. Nur hier eingetragene Bestandsimmobilien werden bei aktivem Schalter nach 01 Fundament synchronisiert. Liegt dort bereits eine manuelle Immobilie oder Hypothek, pausiert der Sync zur Klärung."
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                aria-pressed={syncEnabled}
                onClick={onToggleSync}
                className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  syncEnabled
                    ? 'border-[#7ab093]/55 bg-[#7ab093]/15 text-[#9dd0b4]'
                    : 'border-white/15 bg-[#121010] text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {syncEnabled
                    ? 'Sync aktiv (ausschalten)'
                    : 'Optional in 01 Fundament übernehmen'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleAddProperty()}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Immobilie</span>
              </button>
            </div>
          </div>

          {/* Konflikt-Schutz gegen Doppelzählung */}
          {pausedByConflict && conflicts.length > 0 && (
            <div
              role="alert"
              className={`rounded-xl border p-3.5 sm:p-4 space-y-2.5 text-xs ${STATUS_CAUTION.box}`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-[#efe7dd]">
                    Sync pausiert — mögliche Doppelzählung erkannt
                  </p>
                  <p className="text-[#efe7dd]/80 leading-relaxed">
                    In <strong>01 Fundament</strong> liegt bereits{' '}
                    {conflicts.length === 1
                      ? 'ein manueller Eintrag'
                      : `${conflicts.length} manuelle Einträge`}
                    :{' '}
                    {conflicts.map((c, idx) => (
                      <React.Fragment key={c.id}>
                        {idx > 0 ? ', ' : ''}
                        <strong className="text-[#efe7dd]">
                          {c.name}{' '}
                          <span className="yc-privacy-masked tabular-nums">
                            ({c.kind === 'debt' ? '−' : ''}
                            {fmtEuro(c.amount)})
                          </span>
                        </strong>
                      </React.Fragment>
                    ))}
                    . Es wurde <strong>nichts doppelt addiert</strong>. Andere
                    Posten (Notgroschen, Tagesgeld, Altersvorsorge, Konsumkredit)
                    bleiben unberührt.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-6">
                <button
                  type="button"
                  onClick={onResolveReplaceConflicts}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-xl border border-[#e0937a]/60 bg-[#e0937a]/20 px-3 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                >
                  Manuelle Zeile{conflicts.length === 1 ? '' : 'n'} ersetzen
                </button>
                <button
                  type="button"
                  onClick={onResolvePauseSync}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-xl border border-white/15 bg-[#121010] px-3 text-xs font-medium text-[#efe7dd]/80 hover:border-white/30 transition cursor-pointer"
                >
                  Sync pausiert lassen
                </button>
              </div>
            </div>
          )}

          {/* Leerzustand + optionale Übernahme aus den Planungsrechnern */}
          {properties.length === 0 ? (
            <div className={`${SURFACE_LEDGER} p-4 text-xs text-[#efe7dd]/70 space-y-2.5`}>
              <p>
                Du hast noch keine Bestandsimmobilie erfasst. Klicke auf{' '}
                <strong className="text-[#efe7dd]">+ Immobilie</strong> oder
                übernimm einmalig Startwerte aus einem Rechner:
              </p>
              <div className="flex flex-wrap gap-2">
                {eigenheimDraft && eigenheimDraft.marketValueEuro > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAddProperty({
                        name: 'Eigenheim',
                        ...eigenheimDraft,
                      })
                    }
                    className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-white/15 bg-[#121010] px-3 text-[11.5px] font-medium text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    Werte aus Eigenheim-Rechner übernehmen
                  </button>
                )}
                {btlDraft && btlDraft.marketValueEuro > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAddProperty({
                        name: 'Kapitalanlage-Immobilie',
                        ...btlDraft,
                      })
                    }
                    className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-white/15 bg-[#121010] px-3 text-[11.5px] font-medium text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    Werte aus Kapitalanlage übernehmen
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {properties.map((prop) => {
                const equity =
                  Math.max(0, Math.round(prop.marketValueEuro || 0)) -
                  Math.max(0, Math.round(prop.remainingDebtEuro || 0));
                return (
                  <div
                    key={prop.id}
                    className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-3`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        aria-label="Bezeichnung der Immobilie"
                        value={prop.name}
                        onChange={(e) =>
                          handleUpdateProperty(prop.id, { name: e.target.value })
                        }
                        className="min-h-[40px] flex-1 min-w-[160px] rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs font-semibold text-[#efe7dd] outline-none focus:border-[#e0937a]"
                      />
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#efe7dd]/60 tabular-nums whitespace-nowrap">
                          Eigenkapital:{' '}
                          <strong
                            className={`yc-privacy-masked ${
                              equity >= 0 ? 'text-[#e0937a]' : STATUS_CAUTION.text
                            }`}
                          >
                            {fmtEuro(equity)}
                          </strong>
                        </span>
                        <button
                          type="button"
                          aria-label={`${prop.name} entfernen`}
                          onClick={() => handleRemoveProperty(prop.id)}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#141211] text-[#efe7dd]/55 hover:border-[#c96a61]/50 hover:text-[#e3968f] transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      <label className="block space-y-1">
                        <span className="text-[10.5px] text-[#efe7dd]/70">
                          Verkehrswert (€)
                        </span>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Verkehrswert für ${prop.name}`}
                            value={fmtInt(prop.marketValueEuro)}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^\d]/g, '');
                              handleUpdateProperty(prop.id, {
                                marketValueEuro: digits === '' ? 0 : Number(digits),
                              });
                            }}
                            className="yc-privacy-masked min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#efe7dd]/45">
                            €
                          </span>
                        </div>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10.5px] text-[#efe7dd]/70">
                          Restschuld (€)
                        </span>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Restschuld für ${prop.name}`}
                            value={fmtInt(prop.remainingDebtEuro)}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^\d]/g, '');
                              handleUpdateProperty(prop.id, {
                                remainingDebtEuro: digits === '' ? 0 : Number(digits),
                              });
                            }}
                            className={`yc-privacy-masked min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-xs font-semibold tabular-nums outline-none focus:border-[#e0937a] ${
                              prop.remainingDebtEuro > 0
                                ? STATUS_CAUTION.text
                                : 'text-[#efe7dd]'
                            }`}
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#efe7dd]/45">
                            €
                          </span>
                        </div>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10.5px] text-[#efe7dd]/70">
                          Wertsteigerung (% p. a.)
                        </span>
                        <input
                          type="number"
                          step={0.1}
                          min={-20}
                          max={25}
                          aria-label={`Wertsteigerung für ${prop.name}`}
                          value={prop.appreciationPct}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            if (Number.isFinite(raw)) {
                              handleUpdateProperty(prop.id, {
                                appreciationPct: clamp(raw, -20, 25),
                              });
                            }
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10.5px] text-[#efe7dd]/70">
                          Kreditzins (% p. a.)
                        </span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          max={25}
                          aria-label={`Kreditzins für ${prop.name}`}
                          value={prop.debtInterestPct}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            if (Number.isFinite(raw)) {
                              handleUpdateProperty(prop.id, {
                                debtInterestPct: clamp(raw, 0, 25),
                              });
                            }
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}

              {syncEnabled && !pausedByConflict && onNavigateToFundament && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.06] px-3.5 py-2.5 text-xs">
                  <span className="text-[#efe7dd]/85 tabular-nums">
                    Synchronisiert nach 01 Fundament:{' '}
                    <strong className="yc-privacy-masked text-[#efe7dd]">
                      {fmtEuro(totalValue)}
                    </strong>{' '}
                    Wert ·{' '}
                    <strong className="yc-privacy-masked text-[#e3968f]">
                      −{fmtEuro(totalDebt)}
                    </strong>{' '}
                    Restschuld
                  </span>
                  <button
                    type="button"
                    onClick={onNavigateToFundament}
                    className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-[#9dd0b4] hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>In 01 Fundament ansehen</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
