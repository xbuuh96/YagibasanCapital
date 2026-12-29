import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  ArrowRight,
  PieChart,
  Home,
  Sparkles,
  TrendingUp,
  Copy,
  Check,
  RotateCcw,
  Lock,
  Unlock,
  SlidersHorizontal,
} from 'lucide-react';

export interface BudgetRechnerModalProps {
  /** Steuert die Sichtbarkeit des Modals */
  isOpen?: boolean;
  /** Callback zum Schließen des Modals */
  onClose?: () => void;
  /** Callback zum Wechseln ins 1:1 Mentoring-Audit */
  onOpenAudit?: () => void;
  /** Callback zum Scrollen zum kostenlosen Budgetplaner */
  onNavigateToBudget?: () => void;
  /** Brücke: Öffnet den Zinseszins-Rechner mit dem aktuellen Vermögensaufbau-Betrag */
  onContinueToCompound?: (monthlySavingsAmount: number) => void;
  /** Optional vorbefülltes monatliches Nettoeinkommen aus dem Brutto-Netto-Rechner */
  prefilledNetIncome?: number | null;
  /** Zähler, damit eine erneute Übernahme desselben Betrags zuverlässig ausgelöst wird */
  prefillVersion?: number;
}

type CategoryKey = 'fixed' | 'leisure' | 'wealth';
type PresetId = '50-30-20' | '60-20-20' | '40-20-40' | '30-20-50';

interface AllocationPercentages {
  fixed: number;
  leisure: number;
  wealth: number;
}

interface BudgetPreset {
  id: PresetId;
  badge: string;
  name: string;
  hint: string;
  ratios: AllocationPercentages;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';

const INCOME_LIMITS = {
  min: 500,
  max: 15000,
  step: 50,
  defaultValue: 2800,
} as const;

const BUDGET_PRESETS: readonly BudgetPreset[] = [
  {
    id: '50-30-20',
    badge: '50/30/20',
    name: 'Klassiker',
    hint: 'Ausgewogene Basis für Alltag, Freizeit & Aufbau.',
    ratios: { fixed: 50, leisure: 30, wealth: 20 },
  },
  {
    id: '60-20-20',
    badge: '60/20/20',
    name: 'Hohe Fixkosten',
    hint: 'Mehr Spielraum für Miete & laufende Kosten.',
    ratios: { fixed: 60, leisure: 20, wealth: 20 },
  },
  {
    id: '40-20-40',
    badge: '40/20/40',
    name: 'Turbo',
    hint: 'Beschleunigter Vermögensaufbau mit starker Sparquote.',
    ratios: { fixed: 40, leisure: 20, wealth: 40 },
  },
  {
    id: '30-20-50',
    badge: '30/20/50',
    name: 'Radikal',
    hint: 'Maximale Sparquote & konsequenter FIRE-Fokus.',
    ratios: { fixed: 30, leisure: 20, wealth: 50 },
  },
];

const DEFAULT_PRESET_ID: PresetId = '50-30-20';
const DEFAULT_RATIOS: AllocationPercentages = {
  fixed: 50,
  leisure: 30,
  wealth: 20,
};

const CATEGORY_META: ReadonlyArray<{
  key: CategoryKey;
  label: string;
  shortLabel: string;
}> = [
  { key: 'fixed', label: 'Fixkosten', shortLabel: 'Fixkosten' },
  { key: 'leisure', label: 'Freizeit & Leben', shortLabel: 'Freizeit' },
  { key: 'wealth', label: 'Vermögensaufbau', shortLabel: 'Vermögensaufbau' },
];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Berechnet die exakte horizontale Mitte des 22px-Slider-Thumbs für Skalen-Labels */
const sliderThumbCenterLeft = (
  value: number,
  min: number,
  max: number
): string => {
  const ratio = (value - min) / (max - min);
  const pct = ratio * 100;
  const thumbOffsetPx = (0.5 - ratio) * 22;
  return `calc(${pct.toFixed(4)}% + ${thumbOffsetPx.toFixed(2)}px)`;
};

/** Formatiert Beträge sauber im deutschen Währungsformat ohne Nachkommastellen */
const formatEuro = (value: number): string => {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
};

/** Kompakte Y-Achsen-Formatierung für den 12-Monats-Chart */
const formatAxisEuro = (value: number): string => {
  if (value >= 1_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value / 1_000_000)} Mio.`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value / 1000)}k €`;
  }
  return `${Math.round(value)} €`;
};

/**
 * Strikte 100-%-Ausgleichslogik:
 * Garantiert zu jedem Zeitpunkt `fixed + leisure + wealth === 100` (ganzzahlig, [0..100]).
 * Wenn eine andere Kategorie gesperrt ist (`lockedKey`), übernimmt ausschließlich
 * die verbleibende ungesperrte Kategorie die Differenz.
 */
const rebalanceAllocation = (
  current: AllocationPercentages,
  changedKey: CategoryKey,
  desiredRaw: number,
  lockedKey: CategoryKey | null
): AllocationPercentages => {
  if (lockedKey === changedKey) {
    return current;
  }

  const allKeys: CategoryKey[] = ['fixed', 'leisure', 'wealth'];
  const otherKeys = allKeys.filter((k) => k !== changedKey);

  if (lockedKey !== null) {
    const unlockedOther = otherKeys.find((k) => k !== lockedKey)!;
    const lockedVal = current[lockedKey];
    const maxForChanged = Math.max(0, 100 - lockedVal);
    const nextChanged = Math.round(clamp(desiredRaw, 0, maxForChanged));
    const nextOther = 100 - lockedVal - nextChanged;

    return {
      ...current,
      [changedKey]: nextChanged,
      [unlockedOther]: nextOther,
    };
  }

  const [keyA, keyB] = otherKeys;
  const nextChanged = Math.round(clamp(desiredRaw, 0, 100));
  const remaining = 100 - nextChanged;
  const otherSum = current[keyA] + current[keyB];

  let nextA: number;
  let nextB: number;
  if (otherSum > 0) {
    nextA = Math.round((current[keyA] / otherSum) * remaining);
    nextB = remaining - nextA;
  } else {
    nextA = Math.floor(remaining / 2);
    nextB = remaining - nextA;
  }

  return {
    ...current,
    [changedKey]: nextChanged,
    [keyA]: nextA,
    [keyB]: nextB,
  };
};

export const BudgetRechnerModal: React.FC<BudgetRechnerModalProps> = ({
  isOpen = false,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  onContinueToCompound,
  prefilledNetIncome = null,
  prefillVersion = 0,
}) => {
  const [netIncome, setNetIncome] = useState<number>(INCOME_LIMITS.defaultValue);
  const [netIncomeInput, setNetIncomeInput] = useState<string>(
    String(INCOME_LIMITS.defaultValue)
  );
  const [wasPrefilledFromBruttoNetto, setWasPrefilledFromBruttoNetto] =
    useState<boolean>(false);
  const [activePresetId, setActivePresetId] =
    useState<PresetId>(DEFAULT_PRESET_ID);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [ratios, setRatios] = useState<AllocationPercentages>(DEFAULT_RATIOS);
  const [lockedKey, setLockedKey] = useState<CategoryKey | null>(null);

  // Interaktiver Hover-/Tap-Zustand für den 12-Monats-Chart
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);

  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  // Übernimmt automatisch das Monats-Netto aus dem Brutto-Netto-Rechner
  useEffect(() => {
    if (prefilledNetIncome !== null && prefillVersion > 0) {
      const clamped = Math.round(
        clamp(prefilledNetIncome, INCOME_LIMITS.min, INCOME_LIMITS.max)
      );
      setNetIncome(clamped);
      setNetIncomeInput(String(clamped));
      setWasPrefilledFromBruttoNetto(true);
    }
  }, [prefilledNetIncome, prefillVersion]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // ESC-Taste schließt das Modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const breakdown = useMemo(() => {
    const fixedCosts = Math.round(netIncome * (ratios.fixed / 100));
    const lifestyle =
      ratios.wealth === 0
        ? Math.max(0, netIncome - fixedCosts)
        : Math.round(netIncome * (ratios.leisure / 100));
    const wealthBuilding =
      ratios.wealth === 0
        ? 0
        : Math.max(0, netIncome - fixedCosts - lifestyle);
    return {
      fixedCosts,
      lifestyle,
      wealthBuilding,
      annualWealth: wealthBuilding * 12,
      annualIncome: netIncome * 12,
    };
  }, [netIncome, ratios]);

  const monthlySeries = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      const fixedCum = breakdown.fixedCosts * month;
      const leisureCum = breakdown.lifestyle * month;
      const wealthCum = breakdown.wealthBuilding * month;
      const totalCum = fixedCum + leisureCum + wealthCum;
      return { month, fixedCum, leisureCum, wealthCum, totalCum };
    });
  }, [breakdown]);

  const activeMonthNum = hoveredMonth ?? selectedMonth;
  const activeMonthPoint =
    activeMonthNum !== null ? monthlySeries[activeMonthNum - 1] ?? null : null;

  const activePreset = useMemo(
    () =>
      BUDGET_PRESETS.find((p) => p.id === activePresetId) ?? BUDGET_PRESETS[0],
    [activePresetId]
  );

  const incomeFillPercent =
    ((netIncome - INCOME_LIMITS.min) /
      (INCOME_LIMITS.max - INCOME_LIMITS.min)) *
    100;

  const isDefaultState =
    netIncome === INCOME_LIMITS.defaultValue &&
    !isCustomMode &&
    activePresetId === DEFAULT_PRESET_ID &&
    ratios.fixed === DEFAULT_RATIOS.fixed &&
    ratios.leisure === DEFAULT_RATIOS.leisure &&
    ratios.wealth === DEFAULT_RATIOS.wealth &&
    lockedKey === null;

  if (!isOpen) {
    return null;
  }

  const handleBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    mouseDownOnBackdropRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (
      mouseDownOnBackdropRef.current &&
      event.target === event.currentTarget
    ) {
      onClose?.();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const handleReset = () => {
    setNetIncome(INCOME_LIMITS.defaultValue);
    setNetIncomeInput(String(INCOME_LIMITS.defaultValue));
    setActivePresetId(DEFAULT_PRESET_ID);
    setIsCustomMode(false);
    setRatios(DEFAULT_RATIOS);
    setLockedKey(null);
    setWasPrefilledFromBruttoNetto(false);
    setHoveredMonth(null);
    setSelectedMonth(null);
  };

  const handleSelectPreset = (preset: BudgetPreset) => {
    setActivePresetId(preset.id);
    setRatios(preset.ratios);
    setIsCustomMode(false);
    setLockedKey(null);
  };

  const handleToggleCustomMode = () => {
    setIsCustomMode((prev) => {
      const next = !prev;
      if (!next) {
        setLockedKey(null);
      }
      return next;
    });
  };

  const handleRatioChange = (key: CategoryKey, nextVal: number) => {
    setRatios((prev) => rebalanceAllocation(prev, key, nextVal, lockedKey));
  };

  const handleToggleLock = (key: CategoryKey) => {
    setLockedKey((prev) => (prev === key ? null : key));
  };

  const updateNetIncome = (val: number) => {
    const clamped = Math.round(
      clamp(val, INCOME_LIMITS.min, INCOME_LIMITS.max)
    );
    setNetIncome(clamped);
    setNetIncomeInput(String(clamped));
    setWasPrefilledFromBruttoNetto(false);
  };

  const handleNetIncomeText = (raw: string) => {
    setNetIncomeInput(raw);
    setWasPrefilledFromBruttoNetto(false);
    const parsed = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) {
      setNetIncome(
        Math.round(clamp(parsed, INCOME_LIMITS.min, INCOME_LIMITS.max))
      );
    }
  };

  const handleCopyResult = async () => {
    const quoteLabel = isCustomMode
      ? `Individuell (${ratios.fixed}/${ratios.leisure}/${ratios.wealth})`
      : `${activePreset.badge} – ${activePreset.name}`;

    const shareText = [
      `Yagibasan Budget-Rechner`,
      `Nettoeinkommen: ${formatEuro(netIncome)} / Monat · Modell: ${quoteLabel}`,
      `Vermögensaufbau: ${formatEuro(breakdown.wealthBuilding)} / Monat (${formatEuro(
        breakdown.annualWealth
      )} / Jahr) · ${ratios.wealth} % Sparquote`,
      `Fixkosten (${ratios.fixed} %): ${formatEuro(
        breakdown.fixedCosts
      )} · Freizeit & Leben (${ratios.leisure} %): ${formatEuro(
        breakdown.lifestyle
      )}`,
      `Werte für Generationen · yagibasan-capital.de`,
    ].join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      setCopied(false);
    }
  };

  const maxAnnualTotal = Math.max(1, breakdown.annualIncome);
  const canContinueToCompound = breakdown.wealthBuilding >= 25;

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/[0.92] p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-rechner-title"
    >
      <style>{`
        .font-serif-elegant {
          font-family: 'Playfair Display', Georgia, serif;
        }

        .yagibasan-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }

        .yagibasan-slider:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .yagibasan-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }

        .yagibasan-slider::-webkit-slider-thumb:hover {
          transform: scale(1.08);
          background: #efe7dd;
        }

        .yagibasan-slider::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }
      `}</style>

      {/* Mobile: Fullscreen/Scroll-Sheet; Desktop: Zentriertes Dark-Luxury-Modal (max-w-2xl) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative min-h-screen sm:min-h-0 sm:my-auto w-full max-w-2xl overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border sm:border-white/10 bg-[#111111] shadow-[0_25px_80px_rgba(0,0,0,0.85)]"
      >
        {/* Top-Akzentlinie */}
        <div className="h-1 w-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#c07a63]" />

        {/* 1. Header */}
        <div className="relative border-b border-white/10 bg-[#1a1a1a]/65 px-4 py-5 sm:px-8 sm:py-6">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Budget-Rechner schließen"
              className="absolute right-3.5 top-3.5 sm:right-6 sm:top-6 flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/10 bg-[#0a0a0a]/80 text-neutral-400 transition hover:border-[#e0937a]/50 hover:text-[#efe7dd] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 px-12 sm:justify-start sm:gap-3 sm:pl-0 sm:pr-11">
            <div className="flex w-full items-center justify-center sm:w-auto sm:justify-start">
              {!headerLogoError ? (
                <img
                  src={LOGO_SRC}
                  alt="Yagibasan Capital Logo"
                  onError={() => setHeaderLogoError(true)}
                  className="h-9 sm:h-10 w-auto object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.22)]"
                />
              ) : (
                <span className="font-serif-elegant text-base sm:text-lg font-semibold tracking-wider text-[#efe7dd]">
                  YAGIBASAN <span className="text-[#e0937a]">CAPITAL</span>
                </span>
              )}
            </div>
            <span className="hidden sm:inline-block h-4 w-px bg-white/15" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
              <PieChart className="h-3 w-3 shrink-0" />
              <span>Budget-Rechner</span>
            </span>
            <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
              Schritt 2 / 6
            </span>
          </div>

          <div className="mt-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 flex-1 sm:pr-2">
              <h2
                id="budget-rechner-title"
                className="font-serif-elegant text-2xl sm:text-3xl font-semibold tracking-tight text-[#efe7dd]"
              >
                Dein Netto-Budget auf einen Blick
              </h2>
              <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                Wähle ein Verteilungs-Modell oder stelle Fixkosten, Freizeit und
                Vermögensaufbau individuell ein.
              </p>
            </div>

            {/* Dezenter „Zurücksetzen“-Button im Header */}
            <button
              type="button"
              onClick={handleReset}
              disabled={isDefaultState}
              aria-label="Budget-Rechner zurücksetzen"
              className={`inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                isDefaultState
                  ? 'border-white/5 bg-[#0a0a0a]/40 text-neutral-600 cursor-default'
                  : 'border-white/15 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd] cursor-pointer'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Zurücksetzen</span>
            </button>
          </div>
        </div>

        <div className="space-y-6 p-4 pb-8 sm:p-8">
          {/* 2. Eingabebereich: Nettoeinkommen + Verteilungs-Presets + Individuell-Modus */}
          <div className="space-y-5 rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
            {/* Monatliches Nettoeinkommen */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="budget-net-income-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Monatliches Nettoeinkommen
                  </label>
                  {wasPrefilledFromBruttoNetto && (
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap">
                      Aus Brutto-Netto-Rechner übernommen
                    </span>
                  )}
                </div>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="budget-net-income-input"
                    type="number"
                    min={INCOME_LIMITS.min}
                    max={INCOME_LIMITS.max}
                    step={INCOME_LIMITS.step}
                    value={netIncomeInput}
                    onChange={(e) => handleNetIncomeText(e.target.value)}
                    onBlur={() => updateNetIncome(netIncome)}
                    aria-label="Monatliches Nettoeinkommen in Euro"
                    className="w-24 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-medium text-neutral-400 whitespace-nowrap">
                    € / Monat
                  </span>
                </div>
              </div>

              <input
                id="budget-net-income-slider"
                type="range"
                min={INCOME_LIMITS.min}
                max={INCOME_LIMITS.max}
                step={INCOME_LIMITS.step}
                value={netIncome}
                onChange={(e) => updateNetIncome(Number(e.target.value))}
                aria-label="Monatliches Nettoeinkommen Schieberegler"
                aria-valuetext={`${formatEuro(netIncome)} pro Monat`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${incomeFillPercent}%, #0a0a0a ${incomeFillPercent}%, #0a0a0a 100%)`,
                }}
              />

              <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  500 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      5000,
                      INCOME_LIMITS.min,
                      INCOME_LIMITS.max
                    ),
                  }}
                >
                  5.000 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      10000,
                      INCOME_LIMITS.min,
                      INCOME_LIMITS.max
                    ),
                  }}
                >
                  10.000 €
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  15.000 €
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* 4 Auswählbare Verteilungs-Presets */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-neutral-200">
                  Verteilungs-Modell
                </span>
                <span className="text-[11px] text-neutral-400 tabular-nums whitespace-nowrap">
                  Aktuell: {ratios.fixed}/{ratios.leisure}/{ratios.wealth}
                </span>
              </div>

              <div
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Verteilungs-Presets auswählen"
              >
                {BUDGET_PRESETS.map((preset) => {
                  const isSelected =
                    !isCustomMode && activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectPreset(preset)}
                      className={`min-h-[44px] w-full rounded-xl border px-3.5 py-3 text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-[#e0937a]/80 bg-[#e0937a]/[0.12] shadow-[0_0_20px_rgba(224,147,122,0.14)]'
                          : 'border-white/10 bg-[#0a0a0a]/80 hover:border-[#e0937a]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs sm:text-sm font-semibold ${
                            isSelected ? 'text-[#efe7dd]' : 'text-neutral-200'
                          }`}
                        >
                          {preset.name}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap ${
                            isSelected
                              ? 'border-[#e0937a]/65 bg-[#e0937a]/20 text-[#e0937a]'
                              : 'border-white/15 bg-white/5 text-neutral-300'
                          }`}
                        >
                          {preset.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-neutral-400">
                        {preset.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individuell einstellen (Toggle / Haken mit strikter 100-%-Logik & Schloss-Icon) */}
            <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
              <div className="flex min-h-[44px] sm:min-h-0 items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#e0937a]" />
                  <div className="min-w-0">
                    <label
                      htmlFor="budget-custom-toggle"
                      onClick={handleToggleCustomMode}
                      className="block text-xs sm:text-sm font-medium text-[#efe7dd] cursor-pointer select-none"
                    >
                      Individuell einstellen
                    </label>
                    <p className="text-[11px] text-neutral-400">
                      Eigene Quoten definieren – Summe bleibt immer exakt 100 %.
                    </p>
                  </div>
                </div>

                <button
                  id="budget-custom-toggle"
                  type="button"
                  role="switch"
                  aria-checked={isCustomMode}
                  aria-label="Individuell einstellen umschalten"
                  onClick={handleToggleCustomMode}
                  className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 cursor-pointer ${
                    isCustomMode
                      ? 'border-[#e0937a] bg-[#e0937a]/25'
                      : 'border-white/20 bg-[#111111]'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full transition-transform duration-300 ${
                      isCustomMode
                        ? 'translate-x-5 bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.8)]'
                        : 'translate-x-0 bg-neutral-500'
                    }`}
                  />
                </button>
              </div>

              {isCustomMode && (
                <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-neutral-400">
                      Schloss-Icon sperrt eine Kategorie für gezielten Ausgleich.
                    </span>
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                      Summe: {ratios.fixed + ratios.leisure + ratios.wealth} %
                    </span>
                  </div>

                  {CATEGORY_META.map((cat) => {
                    const value = ratios[cat.key];
                    const isLocked = lockedKey === cat.key;
                    const maxAllowed =
                      lockedKey !== null && lockedKey !== cat.key
                        ? 100 - ratios[lockedKey]
                        : 100;
                    const euroPreview =
                      cat.key === 'fixed'
                        ? breakdown.fixedCosts
                        : cat.key === 'leisure'
                        ? breakdown.lifestyle
                        : breakdown.wealthBuilding;

                    return (
                      <div key={cat.key} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleLock(cat.key)}
                              aria-pressed={isLocked}
                              aria-label={
                                isLocked
                                  ? `${cat.label} entsperren`
                                  : `${cat.label} sperren`
                              }
                              title={
                                isLocked
                                  ? `${cat.label} entsperren`
                                  : `${cat.label} sperren`
                              }
                              className={`flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                                isLocked
                                  ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#e0937a]'
                                  : 'border-white/15 bg-[#111111] text-neutral-400 hover:border-[#e0937a]/50 hover:text-[#efe7dd]'
                              }`}
                            >
                              {isLocked ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <Unlock className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <div>
                              <label
                                htmlFor={`custom-ratio-${cat.key}`}
                                className="block text-xs sm:text-sm font-medium text-[#efe7dd]"
                              >
                                {cat.label}
                              </label>
                              <span className="text-[11px] text-neutral-400 tabular-nums whitespace-nowrap">
                                {formatEuro(euroPreview)} / Monat
                                {isLocked ? ' · Gesperrt' : ''}
                              </span>
                            </div>
                          </div>

                          <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#111111] px-2.5 py-1 focus-within:border-[#e0937a]">
                            <input
                              id={`custom-ratio-${cat.key}`}
                              type="number"
                              min={0}
                              max={maxAllowed}
                              step={1}
                              disabled={isLocked}
                              value={value}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (!Number.isNaN(parsed)) {
                                  handleRatioChange(cat.key, parsed);
                                }
                              }}
                              aria-label={`${cat.label} Anteil in Prozent`}
                              className="w-12 bg-transparent text-right text-sm sm:text-base font-bold text-[#e0937a] tabular-nums outline-none disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                            <span className="ml-1 text-xs font-semibold text-neutral-400">
                              %
                            </span>
                          </div>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          disabled={isLocked}
                          value={value}
                          onChange={(e) =>
                            handleRatioChange(cat.key, Number(e.target.value))
                          }
                          aria-label={`${cat.label} Prozent Schieberegler`}
                          aria-valuetext={`${value} Prozent`}
                          className="yagibasan-slider"
                          style={{
                            background: `linear-gradient(to right, #e0937a 0%, #e0937a ${value}%, #111111 ${value}%, #111111 100%)`,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 3. Auswertung: Dynamischer Verteilungsbalken, 1-Zeilen-Zusammenfassung & 3 Kacheln */}
          <div className="space-y-4">
            {/* Dynamischer 3-Segment-Verteilungsbalken */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
              <div className="flex h-3 w-full overflow-hidden rounded-full border border-white/10 bg-[#1a1a1a]">
                <div
                  className="h-full bg-[#efe7dd]/50 transition-all duration-300"
                  style={{ width: `${ratios.fixed}%` }}
                />
                <div
                  className="h-full bg-[#c07a63]/75 transition-all duration-300"
                  style={{ width: `${ratios.leisure}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                  style={{ width: `${ratios.wealth}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-neutral-400">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-[#efe7dd]/55" />
                  Fixkosten ({ratios.fixed} %)
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-[#c07a63]/80" />
                  Freizeit ({ratios.leisure} %)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#e0937a] whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                  Vermögensaufbau ({ratios.wealth} %)
                </span>
              </div>
            </div>

            {/* 1-Zeilen-Zusammenfassung direkt unter dem Verteilungsbalken */}
            <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300">
              Bei{' '}
              <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                {formatEuro(netIncome)} Netto
              </span>{' '}
              fließen{' '}
              <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                {formatEuro(breakdown.wealthBuilding)} / Monat
              </span>{' '}
              (
              <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                {formatEuro(breakdown.annualWealth)} / Jahr
              </span>
              ) in den Vermögensaufbau –{' '}
              <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                {ratios.wealth} % Sparquote
              </span>
              .
            </p>

            {/* 3 Kacheln im Kupfer-Creme-Design */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Kachel 1: Fixkosten */}
              <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#1a1a1a] to-[#0f0f0f] p-4 sm:p-5 shadow-[0_12px_35px_rgba(0,0,0,0.5)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/80 whitespace-nowrap">
                    <Home className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>{ratios.fixed} % Fixkosten</span>
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-neutral-300 whitespace-nowrap">
                    Basis
                  </span>
                </div>
                <p className="mt-3 font-serif-elegant text-2xl sm:text-3xl font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatEuro(breakdown.fixedCosts)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                  Miete, Nebenkosten, Versicherungen, Lebensmittel
                </p>
              </div>

              {/* Kachel 2: Freizeit & Leben */}
              <div className="rounded-2xl border border-[#e0937a]/25 bg-gradient-to-b from-[#1a1a1a] to-[#0f0f0f] p-4 sm:p-5 shadow-[0_12px_35px_rgba(0,0,0,0.5)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/80 whitespace-nowrap">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>{ratios.leisure} % Freizeit &amp; Leben</span>
                  </span>
                  <span className="rounded-full border border-[#e0937a]/25 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap">
                    Genuss
                  </span>
                </div>
                <p className="mt-3 font-serif-elegant text-2xl sm:text-3xl font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatEuro(breakdown.lifestyle)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                  Reisen, Restaurant, Hobbys, Shopping
                </p>
              </div>
            </div>

            {/* Kachel 3: Vermögensaufbau (Highlight-Kachel + dynamische Brücke) */}
            <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/65 bg-gradient-to-br from-[#231814] via-[#151110] to-[#0a0a0a] p-5 sm:p-6 shadow-[0_18px_50px_rgba(0,0,0,0.7),0_0_28px_rgba(224,147,122,0.14)]">
              <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[#e0937a]/15 blur-3xl" />

              <div className="relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#e0937a] whitespace-nowrap">
                    <TrendingUp className="h-4 w-4 shrink-0" />
                    <span>{ratios.wealth} % Vermögensaufbau</span>
                  </span>
                  <span className="rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd] whitespace-nowrap">
                    Dein Zukunfts-Motor
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <p className="font-serif-elegant text-3xl sm:text-4xl font-bold tabular-nums whitespace-nowrap">
                    <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                      {formatEuro(breakdown.wealthBuilding)}
                    </span>
                    <span className="ml-1.5 font-['Montserrat',sans-serif] text-xs sm:text-sm font-normal text-neutral-400">
                      / Monat
                    </span>
                  </p>
                  <p className="text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                    {formatEuro(breakdown.annualWealth)} pro Jahr
                  </p>
                </div>

                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-neutral-300">
                  Notgroschen &amp; langfristiges Investieren
                </p>

                {/* Dynamische Brücke zum Zinseszins-Rechner */}
                {onContinueToCompound && (
                  <button
                    type="button"
                    disabled={!canContinueToCompound}
                    onClick={() =>
                      onContinueToCompound(breakdown.wealthBuilding)
                    }
                    className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-semibold transition ${
                      canContinueToCompound
                        ? 'border-[#e0937a] bg-gradient-to-r from-[#c07a63]/25 via-[#e0937a]/20 to-[#c07a63]/25 text-[#efe7dd] shadow-[0_8px_24px_rgba(224,147,122,0.18)] hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer'
                        : 'border-white/10 bg-[#141414] text-neutral-500 cursor-not-allowed'
                    }`}
                  >
                    <span>
                      {canContinueToCompound
                        ? `Mit diesen ${formatEuro(
                            breakdown.wealthBuilding
                          )} im Zinseszins-Rechner weiterrechnen →`
                        : 'Wähle mindestens 25 € Vermögensaufbau zum Weiterrechnen'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 4. Kompakter 12-Monats-Chart (kumulierter Jahresverlauf, scharfe HTML-Achsen) */}
            <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/85 px-2.5 py-3.5 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
                  12-Monats-Verlauf (kumuliert)
                </span>
                <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                  Jahr gesamt: {formatEuro(breakdown.annualIncome)}
                </span>
              </div>

              {/* Chart-Fläche mit scharfer HTML-Y-Achse + gestapeltem 12-Monats-SVG */}
              <div className="flex items-stretch">
                <div className="relative w-11 sm:w-14 shrink-0 pr-2 text-right text-[10px] sm:text-xs tabular-nums whitespace-nowrap select-none">
                  <span className="absolute right-2 top-0 -translate-y-1/2 text-[#e0937a]">
                    {formatAxisEuro(maxAnnualTotal)}
                  </span>
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500">
                    {formatAxisEuro(maxAnnualTotal / 2)}
                  </span>
                  <span className="absolute right-2 bottom-0 translate-y-1/2 text-neutral-500">
                    0 €
                  </span>
                </div>

                <div
                  className="relative min-h-[180px] sm:min-h-[200px] flex-1 select-none"
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  <svg
                    viewBox="0 0 120 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 block h-full w-full"
                    role="img"
                    aria-label={`Gestapelter 12-Monats-Verlauf für Fixkosten, Freizeit und Vermögensaufbau bis ${formatEuro(
                      breakdown.annualIncome
                    )}`}
                  >
                    <defs>
                      <linearGradient
                        id="budgetBarCopper"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="0%" stopColor="#e0937a" />
                        <stop offset="100%" stopColor="#c07a63" />
                      </linearGradient>
                    </defs>

                    {/* Horizontale Hilfslinien */}
                    {[0, 50, 100].map((yPos) => (
                      <line
                        key={yPos}
                        x1={0}
                        y1={yPos}
                        x2={120}
                        y2={yPos}
                        stroke={
                          yPos === 100
                            ? 'rgba(255,255,255,0.14)'
                            : 'rgba(255,255,255,0.08)'
                        }
                        strokeWidth={1}
                        strokeDasharray={yPos === 100 ? undefined : '3 3'}
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}

                    {/* 12 gestapelte Monatsbalken */}
                    {monthlySeries.map((pt, idx) => {
                      const slotX = idx * 10;
                      const barX = slotX + 1.6;
                      const barW = 6.8;

                      const fixedH = (pt.fixedCum / maxAnnualTotal) * 100;
                      const leisureH = (pt.leisureCum / maxAnnualTotal) * 100;
                      const wealthH = (pt.wealthCum / maxAnnualTotal) * 100;

                      const fixedY = 100 - fixedH;
                      const leisureY = fixedY - leisureH;
                      const wealthY = leisureY - wealthH;

                      const isActive = activeMonthNum === pt.month;

                      return (
                        <g key={pt.month}>
                          {isActive && (
                            <rect
                              x={slotX}
                              y={0}
                              width={10}
                              height={100}
                              fill="rgba(224,147,122,0.08)"
                            />
                          )}
                          {fixedH > 0 && (
                            <rect
                              x={barX}
                              y={fixedY}
                              width={barW}
                              height={fixedH}
                              fill={
                                isActive
                                  ? 'rgba(239,231,221,0.75)'
                                  : 'rgba(239,231,221,0.42)'
                              }
                            />
                          )}
                          {leisureH > 0 && (
                            <rect
                              x={barX}
                              y={leisureY}
                              width={barW}
                              height={leisureH}
                              fill={
                                isActive
                                  ? 'rgba(192,122,99,0.85)'
                                  : 'rgba(192,122,99,0.58)'
                              }
                            />
                          )}
                          {wealthH > 0 && (
                            <rect
                              x={barX}
                              y={wealthY}
                              width={barW}
                              height={wealthH}
                              fill={
                                isActive ? '#e8a58f' : 'url(#budgetBarCopper)'
                              }
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Interaktive Touch-/Hover-Spalten */}
                  <div className="absolute inset-0 flex">
                    {monthlySeries.map((pt) => (
                      <button
                        key={pt.month}
                        type="button"
                        aria-label={`Monat ${pt.month} kumulierte Werte anzeigen`}
                        onMouseEnter={() => setHoveredMonth(pt.month)}
                        onClick={() =>
                          setSelectedMonth((prev) =>
                            prev === pt.month ? null : pt.month
                          )
                        }
                        className="h-full flex-1 cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Scharfe HTML-X-Achsen-Labels (M1 bis M12, überlappungsfrei) */}
              <div className="mt-2 flex items-center justify-between pl-11 sm:pl-14 text-[10px] sm:text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                <span>M1</span>
                <span>M3</span>
                <span>M6</span>
                <span>M9</span>
                <span>M12</span>
              </div>

              {/* Hover-/Tap-Detailbox unterhalb des Charts (stabile Höhe, 0 px Springen) */}
              <div
                aria-live="polite"
                className="mt-2.5 flex min-h-[68px] sm:min-h-[52px] items-center rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-[11px] sm:text-xs"
              >
                {activeMonthPoint ? (
                  <div className="flex w-full flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                        Nach {activeMonthPoint.month}{' '}
                        {activeMonthPoint.month === 1 ? 'Monat' : 'Monaten'}:{' '}
                        <span className="text-[#e0937a]">
                          {formatEuro(activeMonthPoint.totalCum)}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        Vermögensaufbau: {formatEuro(activeMonthPoint.wealthCum)}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-neutral-400 tabular-nums">
                      Fixkosten: {formatEuro(activeMonthPoint.fixedCum)} ·
                      Freizeit: {formatEuro(activeMonthPoint.leisureCum)}
                    </p>
                  </div>
                ) : (
                  <p className="w-full text-neutral-400">
                    Tippe oder fahre über einen Monat (M1–M12) für Jahreswerte.
                  </p>
                )}
              </div>

              {/* Dauerhaft sichtbare Farb-Legende (verschwindet nie beim Hovern/Sliden) */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-neutral-300">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#efe7dd]/50" />
                  <span>Fixkosten</span>
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#c07a63]/75" />
                  <span>Freizeit</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#e0937a] whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e0937a]" />
                  <span>Vermögensaufbau</span>
                </span>
              </div>
            </div>
          </div>

          {/* Einheitliche „Nächster Schritt“-Karte (02 → 03) */}
          {onContinueToCompound && (
            <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
                    Nächster Schritt
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Simuliere deine monatliche Sparrate von{' '}
                    <span className="font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuro(breakdown.wealthBuilding)} / Mt.
                    </span>{' '}
                    im Zinseszins-Rechner.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onContinueToCompound(breakdown.wealthBuilding)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                >
                  <span>In Zinseszins-Rechner</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* 5. Footer-Aktionen */}
          <div className="flex flex-col gap-3 pt-1">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onNavigateToBudget?.()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e0937a]/60 bg-[#1a1a1a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#efe7dd] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition hover:border-[#e0937a] hover:bg-[#e0937a]/15 cursor-pointer"
              >
                <span>Kostenlosen Budgetplaner sichern</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]" />
              </button>

              <button
                type="button"
                onClick={() => onOpenAudit?.()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c07a63] to-[#e0937a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#0a0a0a] shadow-[0_8px_25px_rgba(224,147,122,0.3)] transition hover:from-[#efe7dd] hover:to-[#efe7dd] cursor-pointer"
              >
                <span>1:1 Mentoring-Audit anfragen</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyResult}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium transition cursor-pointer ${
                copied
                  ? 'border-[#e0937a]/70 bg-[#e0937a]/15 text-[#efe7dd]'
                  : 'border-white/15 bg-[#1a1a1a] text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#e0937a]" />
                  <span>Ergebnis kopiert</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#e0937a]" />
                  <span>Ergebnis kopieren</span>
                </>
              )}
            </button>
          </div>

          {/* 6. Rechtlicher Hinweis */}
          <p className="border-t border-white/10 pt-4 text-center text-[11px] leading-relaxed text-neutral-500">
            Hinweis: Keine Anlageberatung – allgemeine Finanzbildung.
          </p>
        </div>
      </div>
    </div>
  );
};

export default BudgetRechnerModal;
