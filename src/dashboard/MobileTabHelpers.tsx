import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Layers,
  Briefcase,
  TrendingUp,
  SlidersHorizontal,
  LayoutGrid,
} from 'lucide-react';
import { STATUS_CAUTION, STATUS_HINT, STATUS_POSITIVE, SURFACE_DATA } from './dashboardTheme';

export interface MobileZoneJumpItem {
  id: string;
  num: string;
  label: string;
}

export interface ActivateMobileZoneDetail {
  tabKey?: string;
  zoneId?: string;
  targetId?: string;
}

export interface ResetMobileZoneDetail {
  tabKey: string;
}

export interface MobileZoneStateDetail {
  tabKey: string;
  activeZoneId: string;
  activeIndex: number;
  totalZones: number;
  showAll: boolean;
}

const MOBILE_TAB_TITLES: Record<string, string> = {
  fundament: 'Fundament',
  einstieg: 'Einstieg',
  kosten: 'Kosten-Röntgen',
  lebensplan: 'Lebensplan',
  immobilie: 'Immobilie',
  projektion: 'Projektion',
  stresstest: 'Stresstest',
  stellschrauben: 'Stellschrauben',
  entnahme: 'Entnahme & Rente',
  steuern: 'Steuern & FIFO',
  vermaechtnis: 'Vermächtnis',
  regeln: 'Regeln & Audit',
};

export const scrollToDashboardTabStart = (): void => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const target = document.getElementById('dashboard-tab-start');
      if (!target) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const isMobileViewport = window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH;
      const offset = isMobileViewport ? 72 : 96;
      const y = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - offset));
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });
};

export const MOBILE_SIDEBAR_BP_WIDTH = 1024; // Tailwind `lg:` breakpoint

export const activateMobileZone = (
  zoneId: string,
  opts?: { tabKey?: string }
): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ActivateMobileZoneDetail>('yc:activate-mobile-zone', {
      detail: { tabKey: opts?.tabKey, zoneId, targetId: zoneId },
    })
  );
};

export const resetMobileZone = (tabKey: string): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ResetMobileZoneDetail>('yc:reset-mobile-zone', {
      detail: { tabKey },
    })
  );
};

export const scrollToZoneWithOffset = (elementId: string): void => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  // Aktiviere zuerst ggf. den umgebenden MobileZonePanel-Tab und klappe MobileCollapsibleSection auf
  window.dispatchEvent(
    new CustomEvent<ActivateMobileZoneDetail>('yc:activate-mobile-zone', {
      detail: { targetId: elementId },
    })
  );
  window.dispatchEvent(
    new CustomEvent('yc:expand-mobile-zone', { detail: { targetId: elementId } })
  );
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const target = document.getElementById(elementId);
      if (!target) return;
      const isMobileViewport = window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH;
      const offset = isMobileViewport ? 76 : 96;
      const y = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - offset));
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });
};

interface MobileZoneContextValue {
  tabKey: string;
  zones: readonly MobileZoneJumpItem[];
  activeZoneId: string;
  showAll: boolean;
  setActiveZoneId: (zoneId: string, opts?: { scroll?: boolean; scrollTargetId?: string }) => void;
  setShowAll: (next: boolean) => void;
  toggleShowAll: () => void;
}

const MobileZoneContext = createContext<MobileZoneContextValue | null>(null);

export const useMobileZoneContext = (): MobileZoneContextValue | null =>
  useContext(MobileZoneContext);

/**
 * Verwaltet den aktiven Zonen-Tab eines Haupt-Tabs (Mobil < lg & Desktop lg+),
 * ohne inaktive Zonen zu unmounten (Print zeigt per `print:block` immer alle Zonen).
 */
export const MobileZoneProvider: React.FC<{
  tabKey: string;
  zones: readonly MobileZoneJumpItem[];
  onActiveZoneChange?: (zoneId: string) => void;
  children: React.ReactNode;
}> = ({ tabKey, zones, onActiveZoneChange, children }) => {
  const firstZoneId = zones[0]?.id ?? '';
  const [activeZoneId, setActiveZoneIdState] = useState<string>(firstZoneId);
  const [showAll, setShowAll] = useState<boolean>(false);

  // Wenn sich die Zonenliste ändert (z. B. Tab 05 Eigenheim <-> Kapitalanlage), sicher auf gültige Zone stellen
  const effectiveActiveZoneId = useMemo(() => {
    if (zones.some((z) => z.id === activeZoneId)) return activeZoneId;
    return firstZoneId;
  }, [zones, activeZoneId, firstZoneId]);

  useEffect(() => {
    if (onActiveZoneChange && effectiveActiveZoneId) {
      onActiveZoneChange(effectiveActiveZoneId);
    }
  }, [effectiveActiveZoneId, onActiveZoneChange]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const foundIdx = zones.findIndex((z) => z.id === effectiveActiveZoneId);
    const activeIndex = foundIdx >= 0 ? foundIdx : 0;
    window.dispatchEvent(
      new CustomEvent<MobileZoneStateDetail>('yc:mobile-zone-state', {
        detail: {
          tabKey,
          activeZoneId: effectiveActiveZoneId,
          activeIndex,
          totalZones: zones.length,
          showAll,
        },
      })
    );
  }, [tabKey, zones, effectiveActiveZoneId, showAll]);

  const setActiveZoneId = useCallback(
    (nextZoneId: string, opts?: { scroll?: boolean; scrollTargetId?: string }) => {
      if (!nextZoneId) return;
      setActiveZoneIdState(nextZoneId);
      if (onActiveZoneChange) onActiveZoneChange(nextZoneId);
      if (opts?.scroll) {
        const scrollId = opts.scrollTargetId ?? nextZoneId;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const el = document.getElementById(scrollId);
            if (!el) return;
            const isMobileViewport = window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH;
            const offset = isMobileViewport ? 76 : 96;
            const y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - offset));
            window.scrollTo({ top: y, behavior: 'smooth' });
          });
        });
      }
    },
    [onActiveZoneChange]
  );

  const setShowAllSafe = useCallback((next: boolean) => {
    setShowAll(next);
  }, []);

  const toggleShowAll = useCallback(() => {
    setShowAll((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleActivate = (ev: Event) => {
      const detail = (ev as CustomEvent<ActivateMobileZoneDetail>).detail;
      if (!detail) return;
      if (detail.tabKey && detail.tabKey !== tabKey) return;
      if (detail.zoneId && zones.some((z) => z.id === detail.zoneId)) {
        setActiveZoneIdState(detail.zoneId);
        if (onActiveZoneChange) onActiveZoneChange(detail.zoneId);
      } else if (detail.targetId && zones.some((z) => z.id === detail.targetId)) {
        setActiveZoneIdState(detail.targetId);
        if (onActiveZoneChange) onActiveZoneChange(detail.targetId);
      }
    };

    const handleReset = (ev: Event) => {
      const detail = (ev as CustomEvent<ResetMobileZoneDetail>).detail;
      if (!detail || detail.tabKey !== tabKey) return;
      setActiveZoneIdState(firstZoneId);
      setShowAll(false);
      if (onActiveZoneChange && firstZoneId) onActiveZoneChange(firstZoneId);
    };

    window.addEventListener('yc:activate-mobile-zone', handleActivate);
    window.addEventListener('yc:reset-mobile-zone', handleReset);
    return () => {
      window.removeEventListener('yc:activate-mobile-zone', handleActivate);
      window.removeEventListener('yc:reset-mobile-zone', handleReset);
    };
  }, [tabKey, zones, firstZoneId, onActiveZoneChange]);

  const ctxValue = useMemo<MobileZoneContextValue>(
    () => ({
      tabKey,
      zones,
      activeZoneId: effectiveActiveZoneId,
      showAll,
      setActiveZoneId,
      setShowAll: setShowAllSafe,
      toggleShowAll,
    }),
    [tabKey, zones, effectiveActiveZoneId, showAll, setActiveZoneId, setShowAllSafe, toggleShowAll]
  );

  return (
    <MobileZoneContext.Provider value={ctxValue}>
      {children}
    </MobileZoneContext.Provider>
  );
};

/**
 * Neutraler Zonen-Wrapper: Blendet inaktive Zonen auf Mobil & Desktop
 * ausschließlich per CSS (`hidden print:block`) aus — kein JS-Unmount,
 * und im Druck erscheinen immer alle Zonen vollständig.
 */
export const MobileZonePanel: React.FC<{
  zoneId?: string;
  active?: boolean;
  showAll?: boolean;
  children: React.ReactNode;
  id?: string;
  className?: string;
}> = ({ zoneId, active, showAll, children, id, className }) => {
  const ctx = useMobileZoneContext();
  const panelRef = useRef<HTMLDivElement | null>(null);

  const effectiveZoneId = zoneId ?? id ?? '';
  const isActive =
    typeof active === 'boolean'
      ? active
      : ctx && effectiveZoneId
        ? ctx.activeZoneId === effectiveZoneId
        : true;
  const isShowAll =
    typeof showAll === 'boolean' ? showAll : ctx ? ctx.showAll : true;

  // Wenn ein Cross-Zone-Sprung auf ein Kind-Element innerhalb dieses Panels zielt, aktiviere diese Zone automatisch.
  useEffect(() => {
    if (!ctx || !effectiveZoneId) return;
    const handleActivate = (ev: Event) => {
      const detail = (ev as CustomEvent<ActivateMobileZoneDetail>).detail;
      if (!detail) return;
      if (detail.tabKey && detail.tabKey !== ctx.tabKey) return;
      const targetId = detail.targetId ?? detail.zoneId;
      if (!targetId) return;
      if (targetId === effectiveZoneId || (id && targetId === id)) {
        ctx.setActiveZoneId(effectiveZoneId);
        return;
      }
      if (
        panelRef.current &&
        typeof CSS !== 'undefined' &&
        typeof CSS.escape === 'function' &&
        panelRef.current.querySelector(`#${CSS.escape(targetId)}`)
      ) {
        ctx.setActiveZoneId(effectiveZoneId);
      }
    };
    window.addEventListener('yc:activate-mobile-zone', handleActivate);
    return () => window.removeEventListener('yc:activate-mobile-zone', handleActivate);
  }, [ctx, effectiveZoneId, id]);

  return (
    <div
      ref={panelRef}
      id={id}
      className={`${!isActive && !isShowAll ? 'hidden print:block' : 'block'} ${className ?? ''}`}
    >
      {children}
    </div>
  );
};

/**
 * Echte Zonen-Tabs für Mobil & Tablet (< lg).
 * Zeigt standardmäßig nur die aktive Zone; ein dezenter Toggle erlaubt „Alle Zonen untereinander“.
 * Alle Labels bleiben ab 360px vollständig unbeschnitten lesbar (2-Spalten-Raster, >= 44px Touch-Ziel).
 */
export const MobileZoneJumpBar: React.FC<{
  zones: readonly MobileZoneJumpItem[];
  ariaLabel?: string;
  activeZoneId?: string;
  showAll?: boolean;
  onSelectZone?: (zoneId: string) => void;
  onToggleShowAll?: () => void;
  scrollTargetId?: string;
}> = ({
  zones,
  ariaLabel = 'Abschnitte im aktuellen Bereich',
  activeZoneId,
  showAll,
  onSelectZone,
  onToggleShowAll,
  scrollTargetId,
}) => {
  const ctx = useMobileZoneContext();
  const barRef = useRef<HTMLElement | null>(null);

  if (!zones || zones.length < 2) return null;

  const resolvedActiveId = activeZoneId ?? ctx?.activeZoneId ?? zones[0].id;
  const resolvedShowAll = showAll ?? ctx?.showAll ?? false;
  const foundActiveIndex = zones.findIndex((z) => z.id === resolvedActiveId);
  const activeIndex = foundActiveIndex >= 0 ? foundActiveIndex : 0;

  const handleZoneTap = (zoneId: string) => {
    if (onSelectZone) {
      onSelectZone(zoneId);
    } else if (ctx) {
      ctx.setActiveZoneId(zoneId);
    } else {
      scrollToZoneWithOffset(zoneId);
      return;
    }

    if (resolvedShowAll) {
      scrollToZoneWithOffset(zoneId);
      return;
    }

    // Bei Tab-Wechsel zurück zur Zonen-Leiste scrollen, falls sie aus dem Bild gerutscht ist
    requestAnimationFrame(() => {
      if (scrollTargetId) {
        const targetEl = document.getElementById(scrollTargetId);
        if (targetEl) {
          const rect = targetEl.getBoundingClientRect();
          if (rect.top < 64 || rect.top > window.innerHeight * 0.65) {
            const y = Math.max(0, Math.round(rect.top + window.scrollY - 72));
            window.scrollTo({ top: y, behavior: 'smooth' });
          }
        }
        return;
      }
      const barEl = barRef.current;
      if (barEl) {
        const rect = barEl.getBoundingClientRect();
        if (rect.top < 64 || rect.top > window.innerHeight * 0.65) {
          const y = Math.max(0, Math.round(rect.top + window.scrollY - 72));
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }
    });
  };

  const handleToggleAll = () => {
    if (onToggleShowAll) {
      onToggleShowAll();
    } else if (ctx) {
      ctx.toggleShowAll();
    }
  };

  const canToggleAll = Boolean(onToggleShowAll || ctx);

  const handleDesktopZoneClick = (zoneId: string) => {
    if (ctx && resolvedShowAll) {
      ctx.setShowAll(false);
    }
    if (onSelectZone) {
      onSelectZone(zoneId);
    } else if (ctx) {
      ctx.setActiveZoneId(zoneId);
    } else {
      scrollToZoneWithOffset(zoneId);
      return;
    }

    requestAnimationFrame(() => {
      if (scrollTargetId) {
        const targetEl = document.getElementById(scrollTargetId);
        if (targetEl) {
          const rect = targetEl.getBoundingClientRect();
          if (rect.top < 80 || rect.top > window.innerHeight * 0.65) {
            const y = Math.max(0, Math.round(rect.top + window.scrollY - 96));
            window.scrollTo({ top: y, behavior: 'smooth' });
          }
        }
        return;
      }
      const desktopNavEl = barRef.current?.nextElementSibling as HTMLElement | null;
      const targetEl = desktopNavEl ?? barRef.current;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.top < 80 || rect.top > window.innerHeight * 0.65) {
          const y = Math.max(0, Math.round(rect.top + window.scrollY - 96));
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }
    });
  };

  return (
    <>
      <nav
        ref={barRef}
        aria-label={ariaLabel}
        className="wb-no-print lg:hidden print:hidden max-w-full space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] leading-none">
          <span className="font-medium text-[#efe7dd]/65 tabular-nums">
            {resolvedShowAll
              ? `Alle ${zones.length} Teile sichtbar`
              : `Teil ${activeIndex + 1} von ${zones.length}`}
          </span>
          {canToggleAll && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="inline-flex min-h-[28px] -my-1 items-center text-[11px] font-medium text-[#e0937a] hover:text-[#f3c1ae] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
            >
              {resolvedShowAll ? 'Nur aktiv' : 'Alle zeigen'}
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={ariaLabel}
          className="grid grid-cols-2 gap-1.5"
        >
          {zones.map((z) => {
            const isActive = !resolvedShowAll && resolvedActiveId === z.id;
            return (
              <button
                key={z.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleZoneTap(z.id)}
                className={`last:odd:col-span-2 min-h-[44px] w-full px-2.5 py-1.5 rounded-lg inline-flex items-center justify-start gap-1.5 text-[12px] leading-tight text-left border font-medium transition cursor-pointer tabular-nums ${
                  isActive
                    ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                    : 'border-white/10 bg-[#151413] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] active:bg-[#e0937a]/15'
                }`}
              >
                <strong className="shrink-0 font-bold text-[#e0937a]">{z.num}</strong>
                <span className="min-w-0 leading-tight">{z.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop (lg+): ruhige, einzeilige Editorial-Sub-Nav (nicht sticky) */}
      <nav
        aria-label={ariaLabel}
        className="wb-no-print hidden lg:flex print:hidden items-center justify-between gap-4 border-b border-[#e0937a]/[0.14]"
      >
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex min-w-0 items-center gap-1 overflow-x-auto overflow-y-hidden"
        >
          {zones.map((z) => {
            const isActive = !resolvedShowAll && resolvedActiveId === z.id;
            return (
              <button
                key={z.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleDesktopZoneClick(z.id)}
                className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-t-lg px-2.5 xl:px-3 py-2 text-[12.5px] xl:text-[13px] font-medium whitespace-nowrap transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60 ${
                  isActive
                    ? 'bg-[#e0937a]/[0.08] text-[#f4ede3]'
                    : 'bg-transparent text-[#efe7dd]/55 hover:bg-[#e0937a]/[0.05] hover:text-[#efe7dd]/85'
                }`}
              >
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    isActive ? 'text-[#e0937a]' : 'text-[#e0937a]/65'
                  }`}
                >
                  {z.num}
                </span>
                <span className="whitespace-nowrap">{z.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-[#e0937a]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 flex items-center gap-3 pb-1">
          <span className="text-[11.5px] text-[#efe7dd]/45 tabular-nums whitespace-nowrap">
            {resolvedShowAll
              ? `Alle ${zones.length}`
              : `${activeIndex + 1}\u00a0/\u00a0${zones.length}`}
          </span>
          {canToggleAll && (
            <button
              type="button"
              onClick={handleToggleAll}
              className={`inline-flex min-h-[34px] items-center justify-center rounded-lg border px-3 text-[12px] font-medium whitespace-nowrap transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60 ${
                resolvedShowAll
                  ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.12] text-[#f4ede3] hover:bg-[#e0937a]/[0.18]'
                  : 'border-[#e0937a]/25 bg-[#12100f] text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/[0.10]'
              }`}
            >
              {resolvedShowAll ? 'Einzeln zeigen' : 'Alle zeigen'}
            </button>
          )}
        </div>
      </nav>
    </>
  );
};

export const MobileZoneFooterNav: React.FC<{
  tabTitle?: string;
  scrollTargetId?: string;
  desktopNextLabel?: string;
  onDesktopNext?: () => void;
}> = ({ tabTitle, scrollTargetId, desktopNextLabel, onDesktopNext }) => {
  const ctx = useMobileZoneContext();
  if (!ctx || ctx.zones.length < 2 || ctx.showAll) return null;

  const { zones, activeZoneId, tabKey, setActiveZoneId, toggleShowAll } = ctx;
  const foundIdx = zones.findIndex((z) => z.id === activeZoneId);
  const activeIndex = foundIdx >= 0 ? foundIdx : 0;
  const isLast = activeIndex >= zones.length - 1;
  const prevZone = activeIndex > 0 ? zones[activeIndex - 1] : null;
  const nextZone = !isLast ? zones[activeIndex + 1] : null;
  const resolvedTitle = tabTitle ?? MOBILE_TAB_TITLES[tabKey] ?? 'Bereich';

  const handleGoZone = (zoneId: string) => {
    setActiveZoneId(zoneId);
    if (scrollTargetId) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.getElementById(scrollTargetId);
          if (!el) {
            scrollToDashboardTabStart();
            return;
          }
          const y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 72));
          window.scrollTo({ top: y, behavior: 'smooth' });
        });
      });
      return;
    }
    scrollToDashboardTabStart();
  };

  if (isLast) {
    const hasMergedDesktopNext = Boolean(desktopNextLabel && onDesktopNext);
    return (
      <>
        <div
          data-mobile-zone-footer="true"
          className="wb-no-print lg:hidden print:hidden rounded-2xl border border-[#7ab093]/35 bg-[#7ab093]/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-[#7ab093]">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>
              Alle {zones.length} Teile von „{resolvedTitle}“ gesehen
            </span>
          </span>
          {prevZone && (
            <button
              type="button"
              onClick={() => handleGoZone(prevZone.id)}
              className="inline-flex min-h-[44px] -my-2 items-center gap-1 text-[12px] font-medium text-[#efe7dd]/70 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>
                Zurück zu {prevZone.num} {prevZone.label}
              </span>
            </button>
          )}
        </div>

        {/* Desktop (lg+): schlanker Abschluss-Stepper */}
        <div className="wb-no-print hidden lg:flex print:hidden items-center justify-between gap-4 border-t border-[#e0937a]/[0.14] pt-5 mt-2">
          {hasMergedDesktopNext ? (
            <>
              <div className="flex items-center gap-4 min-w-0">
                <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#7ab093] whitespace-nowrap">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>Alle {zones.length} Teile angesehen</span>
                </span>
                {prevZone && (
                  <button
                    type="button"
                    onClick={() => handleGoZone(prevZone.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                    <span>
                      Zurück zu {prevZone.num} {prevZone.label}
                    </span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onDesktopNext}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-[#e0937a] px-5 text-[13px] font-bold text-[#141414] shadow-[0_6px_20px_rgba(224,147,122,0.22)] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70"
              >
                <span>Weiter zu {desktopNextLabel}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#7ab093] whitespace-nowrap">
                <Check className="h-4 w-4 shrink-0" />
                <span>
                  Alle {zones.length} Teile angesehen
                </span>
              </span>
              {prevZone ? (
                <button
                  type="button"
                  onClick={() => handleGoZone(prevZone.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>
                    Zurück zu {prevZone.num} {prevZone.label}
                  </span>
                </button>
              ) : (
                <span />
              )}
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <div
        data-mobile-zone-footer="true"
        className="wb-no-print lg:hidden print:hidden rounded-2xl border border-[#e0937a]/30 bg-[#181412] p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#efe7dd]/80 tabular-nums">
            Teil {activeIndex + 1} von {zones.length} in „{resolvedTitle}“
          </span>
          <div
            aria-hidden="true"
            className="flex items-center gap-1.5 shrink-0"
          >
            {zones.map((z, idx) => (
              <span
                key={z.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex
                    ? 'w-4 bg-[#e0937a]'
                    : idx < activeIndex
                      ? 'w-1.5 bg-[#e0937a]/80'
                      : 'w-1.5 bg-white/15'
                }`}
              />
            ))}
          </div>
        </div>

        {nextZone && (
          <button
            type="button"
            onClick={() => handleGoZone(nextZone.id)}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 py-2.5 text-[13px] font-bold text-[#141414] hover:bg-[#efe7dd] active:opacity-90 transition cursor-pointer tabular-nums"
          >
            <span className="truncate">
              Weiter zu {nextZone.num} · {nextZone.label}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        )}

        <div className="flex items-center justify-between gap-2 text-[12px] text-[#efe7dd]/65">
          {prevZone ? (
            <button
              type="button"
              onClick={() => handleGoZone(prevZone.id)}
              className="inline-flex min-h-[44px] -my-2 items-center gap-1 text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 min-w-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate tabular-nums">
                {prevZone.num} {prevZone.label}
              </span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={toggleShowAll}
            className="inline-flex min-h-[44px] -my-2 shrink-0 items-center text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 whitespace-nowrap tabular-nums"
          >
            Alle {zones.length} Teile zeigen
          </button>
        </div>
      </div>

      {/* Desktop (lg+): elegante, schlanke Zonen-Stepper-Leiste */}
      <div className="wb-no-print hidden lg:flex print:hidden items-center justify-between gap-4 border-t border-[#e0937a]/[0.14] pt-4 mt-2">
        <div className="flex items-center gap-4 min-w-0">
          {prevZone && (
            <button
              type="button"
              onClick={() => handleGoZone(prevZone.id)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>
                {prevZone.num} {prevZone.label}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleShowAll}
            className="inline-flex min-h-[38px] items-center rounded-lg px-2 text-[12.5px] font-medium text-[#efe7dd]/50 hover:text-[#efe7dd]/85 transition cursor-pointer bg-transparent border-0 whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60"
          >
            Alle {zones.length} Teile zeigen
          </button>
        </div>

        {nextZone && (
          <button
            type="button"
            onClick={() => handleGoZone(nextZone.id)}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-5 py-2.5 text-[13px] font-bold text-[#090808] hover:bg-[#efe7dd] active:opacity-90 transition cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60"
          >
            <span>
              Weiter zu {nextZone.num} · {nextZone.label}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        )}
      </div>
    </>
  );
};

export type MobileStickyResultTone = 'positive' | 'copper' | 'caution' | 'neutral';

export const MobileStickyResultBar: React.FC<{
  visibleInZoneId?: string;
  hideWhenVisibleSelector?: string;
  hideWhenVisibleOrPassedSelector?: string;
  hidden?: boolean;
  eyebrow: string;
  value: string;
  tone?: MobileStickyResultTone;
  actionLabel: string;
  onAction: () => void;
}> = ({
  visibleInZoneId,
  hideWhenVisibleSelector,
  hideWhenVisibleOrPassedSelector,
  hidden = false,
  eyebrow,
  value,
  tone = 'copper',
  actionLabel,
  onAction,
}) => {
  const ctx = useMobileZoneContext();
  const [footerVisible, setFooterVisible] = useState(false);

  const isHiddenByCtx = Boolean(
    ctx && (ctx.showAll || (visibleInZoneId && ctx.activeZoneId !== visibleInZoneId))
  );

  useEffect(() => {
    if (isHiddenByCtx || typeof document === 'undefined' || typeof IntersectionObserver === 'undefined') {
      setFooterVisible(false);
      return;
    }

    const visibilityMap = new Map<Element, boolean>();
    const passedMap = new Map<Element, boolean>();

    const recompute = () => {
      let anyHidden = false;
      visibilityMap.forEach((val) => {
        if (val) anyHidden = true;
      });
      passedMap.forEach((val) => {
        if (val) anyHidden = true;
      });
      setFooterVisible(anyHidden);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibilityMap.set(entry.target, entry.isIntersecting);
        });
        recompute();
      },
      { threshold: 0.05 }
    );

    const checkPassed = () => {
      if (!hideWhenVisibleOrPassedSelector) return;
      const targets = document.querySelectorAll(hideWhenVisibleOrPassedSelector);
      const vh = window.innerHeight || 0;
      passedMap.clear();
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        // Hidden sobald der Block im Viewport liegt ODER bereits oberhalb vorbeigescrollt wurde
        const reachedOrPassed = rect.height > 0 && rect.top <= vh;
        passedMap.set(el, reachedOrPassed);
      });
      recompute();
    };

    const attach = () => {
      const footers = document.querySelectorAll('[data-mobile-zone-footer="true"]');
      footers.forEach((el) => observer.observe(el));
      if (hideWhenVisibleSelector) {
        const targets = document.querySelectorAll(hideWhenVisibleSelector);
        targets.forEach((el) => observer.observe(el));
      }
      checkPassed();
    };

    attach();
    const rafId = requestAnimationFrame(attach);

    if (hideWhenVisibleOrPassedSelector) {
      window.addEventListener('scroll', checkPassed, { passive: true });
      window.addEventListener('resize', checkPassed, { passive: true });
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      if (hideWhenVisibleOrPassedSelector) {
        window.removeEventListener('scroll', checkPassed);
        window.removeEventListener('resize', checkPassed);
      }
    };
  }, [isHiddenByCtx, ctx?.activeZoneId, hideWhenVisibleSelector, hideWhenVisibleOrPassedSelector]);

  if (isHiddenByCtx) return null;

  const isVisuallyHidden = hidden || footerVisible;

  const valueColor =
    tone === 'positive'
      ? 'text-[#7ab093]'
      : tone === 'caution'
        ? 'text-[#c96a61]'
        : tone === 'neutral'
          ? 'text-[#efe7dd]'
          : 'text-[#e0937a]';

  return (
    <div
      aria-hidden={isVisuallyHidden}
      style={{ bottom: 'calc(var(--yc-mobile-nav-h) + max(0.45rem, env(safe-area-inset-bottom)) + 10px)' }}
      className={`wb-no-print fixed left-2 right-2 z-30 lg:hidden print:hidden min-h-[48px] rounded-2xl border border-[#e0937a]/30 bg-[#1a1613]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2 transition-all duration-200 ${
        isVisuallyHidden ? 'opacity-0 pointer-events-none translate-y-2' : 'opacity-100 translate-y-0'
      }`}
    >
      <div className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 leading-none truncate">
          {eyebrow}
        </span>
        <span
          className={`mt-1 block text-[13.5px] font-semibold leading-tight tabular-nums truncate ${valueColor}`}
        >
          {value}
        </span>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/15 px-3 text-[12px] font-semibold text-[#efe7dd] hover:bg-[#e0937a]/25 active:bg-[#e0937a]/30 transition cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    </div>
  );
};

export type MobileBottomNavActiveId = 'fundament' | 'depot' | 'projektion' | 'stellschrauben' | 'alle' | null;

/**
 * Fixe, einhändige Bottom-Navigation (5 Buttons) ausschließlich für Mobil & Tablet (< lg).
 * Liegt mit z-40 über Seiteninhalt (z-0/10), Bereiche-Leiste (z-20) und Sticky-Ergebnisleiste (z-30),
 * sowie klar unter Drawern/Modals (z-50+).
 */
export const MobileBottomNav: React.FC<{
  activeId: MobileBottomNavActiveId;
  totalCount?: number;
  onSelectFundament: () => void;
  onSelectDepot: () => void;
  onSelectProjektion: () => void;
  onSelectStellschrauben: () => void;
  onToggleDrawer: () => void;
}> = ({
  activeId,
  totalCount = 13,
  onSelectFundament,
  onSelectDepot,
  onSelectProjektion,
  onSelectStellschrauben,
  onToggleDrawer,
}) => {
  const items: {
    id: Exclude<MobileBottomNavActiveId, null>;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
    onClick: () => void;
  }[] = [
    { id: 'fundament', label: 'Fundament', icon: Layers, onClick: onSelectFundament },
    { id: 'depot', label: 'Depot', icon: Briefcase, onClick: onSelectDepot },
    { id: 'projektion', label: 'Projektion', icon: TrendingUp, onClick: onSelectProjektion },
    { id: 'stellschrauben', label: 'Stellschrauben', icon: SlidersHorizontal, onClick: onSelectStellschrauben },
    { id: 'alle', label: `Alle ${totalCount}`, icon: LayoutGrid, onClick: onToggleDrawer },
  ];

  return (
    <nav
      aria-label="Schnellnavigation (Mobil)"
      className="wb-no-print fixed bottom-0 left-0 right-0 z-40 lg:hidden print:hidden border-t border-[#e0937a]/[0.18] bg-[#100d0b]/[0.94] backdrop-blur-md shadow-[0_-8px_28px_rgba(0,0,0,0.45)] pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/45 to-transparent"
      />
      <div className="flex items-stretch justify-between h-[var(--yc-mobile-nav-h)] px-2.5 sm:px-4 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[48px] min-w-[44px] shrink-0 flex-col items-center justify-center gap-0.5 px-1 pt-1.5 pb-1 font-medium transition cursor-pointer border-0 bg-transparent ${
                isActive
                  ? 'text-[#e0937a]'
                  : 'text-[#efe7dd]/55 hover:text-[#efe7dd]/85'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[3px] left-1/2 -translate-x-1/2 h-[2px] w-7 rounded-full bg-[#e0937a]"
                />
              )}
              <span
                className={`inline-flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[#e0937a]/[0.12]' : 'bg-transparent'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
              </span>
              <span className="whitespace-nowrap text-[10px] max-[374px]:text-[9.5px] leading-tight tracking-[-0.02em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

/**
 * Macht sekundäre Detail-Rechner / Experten-Karten auf Mobil (< md) standardmäßig einklappbar
 * (mit klarer Titel- & Ergebnis-Vorschau), während sie auf Desktop (md+) & im Druck offen bleiben.
 */
export const MobileCollapsibleSection: React.FC<{
  id?: string;
  eyebrow?: string;
  title: string;
  summary?: string;
  defaultOpenMobile?: boolean;
  children: React.ReactNode;
}> = ({
  id,
  eyebrow,
  title,
  summary,
  defaultOpenMobile = false,
  children,
}) => {
  const [isOpenMobile, setIsOpenMobile] = useState<boolean>(defaultOpenMobile);
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<{ targetId?: string }>;
      const targetId = custom.detail?.targetId;
      if (!targetId) return;
      if (id && id === targetId) {
        setIsOpenMobile(true);
        return;
      }
      if (wrapperRef.current && wrapperRef.current.querySelector(`#${CSS.escape(targetId)}`)) {
        setIsOpenMobile(true);
      }
    };
    window.addEventListener('yc:expand-mobile-zone', handler);
    return () => window.removeEventListener('yc:expand-mobile-zone', handler);
  }, [id]);

  return (
    <div ref={wrapperRef} id={id} className={id ? 'scroll-mt-28 space-y-3' : 'space-y-3'}>
      <button
        type="button"
        aria-expanded={isOpenMobile}
        onClick={() => setIsOpenMobile((prev) => !prev)}
        className={`wb-no-print md:hidden flex min-h-[54px] w-full items-center justify-between gap-3 ${SURFACE_DATA} border-[#e0937a]/25 px-4 py-3 text-left hover:border-[#e0937a]/50 transition cursor-pointer`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          {eyebrow && (
            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a] truncate">
              {eyebrow}
            </span>
          )}
          <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
            {title}
          </span>
          {summary && (
            <span className="block text-[11.5px] text-[#efe7dd]/65 tabular-nums truncate">
              {summary}
            </span>
          )}
        </div>
        <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
          <span>{isOpenMobile ? 'Einklappen' : 'Öffnen'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              isOpenMobile ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      <div className={isOpenMobile ? 'block' : 'hidden md:block wb-print-block'}>
        {children}
      </div>
    </div>
  );
};

/**
 * Ruhige, nicht blockierende 1-Zeilen-Bronze-Info ab > 15 % p. a. Rendite-Annahme.
 */
export const OptimisticReturnHint: React.FC<{ ratePct: number }> = ({ ratePct }) => {
  if (!Number.isFinite(ratePct) || ratePct <= 15) return null;
  return (
    <p className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${STATUS_HINT.box}`}>
      Sehr optimistische Annahme — langfristige breite Aktienmärkte lagen historisch meist deutlich darunter.
    </p>
  );
};

export type CheckStatusTier = 'neutral' | 'copper' | 'positive';

export interface CheckStatusMeta {
  safePassed: number;
  safeTotal: number;
  ratio: number;
  tier: CheckStatusTier;
  /** Kurzes Statuswort ohne Zähler: `offen` | `erfüllt` | `stark` */
  word: 'offen' | 'erfüllt' | 'stark';
  /** Einheitliches Pill-Label: z. B. `0/5\u00a0offen`, `2/5\u00a0erfüllt`, `4/5\u00a0stark` */
  label: string;
  dotClass: string;
  pillClass: string;
  textClass: string;
  borderClass: string;
  cardTone: 'neutral' | 'hint' | 'positive';
}

/**
 * Single Source of Truth für alle Live-Ampel-Check-Leisten (Tabs 01–12, Mobil & Desktop).
 * - 0 / X oder X = 0 → neutral (`offen`, kein Alarmrot)
 * - 0 < Quote < 80 % → warmes Kupfer (`erfüllt`, niemals `stark`)
 * - Quote ≥ 80 % → Salbei (`stark`, deckungsgleich zur Hexagon-Legende)
 */
export function getCheckStatusMeta(passed: number, total: number): CheckStatusMeta {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.round(total)) : 0;
  const safePassed = Number.isFinite(passed)
    ? Math.min(Math.max(0, Math.round(passed)), safeTotal)
    : 0;
  const ratio = safeTotal > 0 ? safePassed / safeTotal : 0;

  if (safeTotal === 0 || safePassed === 0) {
    return {
      safePassed,
      safeTotal,
      ratio,
      tier: 'neutral',
      word: 'offen',
      label: `${safePassed}/${safeTotal}\u00a0offen`,
      dotClass: 'bg-[#efe7dd]/35',
      pillClass: 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65',
      textClass: 'text-[#efe7dd]/65',
      borderClass: 'border-[#e0937a]/[0.16]',
      cardTone: 'neutral',
    };
  }

  if (ratio < 0.8) {
    return {
      safePassed,
      safeTotal,
      ratio,
      tier: 'copper',
      word: 'erfüllt',
      label: `${safePassed}/${safeTotal}\u00a0erfüllt`,
      dotClass: 'bg-[#e0937a]',
      pillClass: 'border-[#e0937a]/30 bg-[#e0937a]/[0.08] text-[#e0937a]',
      textClass: 'text-[#e0937a]',
      borderClass: 'border-[#e0937a]/30',
      cardTone: 'hint',
    };
  }

  return {
    safePassed,
    safeTotal,
    ratio,
    tier: 'positive',
    word: 'stark',
    label: `${safePassed}/${safeTotal}\u00a0stark`,
    dotClass: 'bg-[#7ab093]',
    pillClass: 'border-[#7ab093]/30 bg-[#7ab093]/10 text-[#7ab093]',
    textClass: 'text-[#7ab093]',
    borderClass: 'border-[#7ab093]/30',
    cardTone: 'positive',
  };
}

/**
 * Macht Check-Karten („Dein X-Check“) auf Mobil (< lg) standardmäßig als
 * 1 schlanke aufklappbare Zeile sichtbar; Desktop (lg+) & Druck bleiben unverändert offen.
 */
export const MobileCollapsibleCheckCard: React.FC<{
  title: string;
  passedCount?: number;
  totalCount?: number;
  scoreLabel?: string;
  tone?: 'neutral' | 'positive' | 'hint' | 'caution';
  className?: string;
  children: React.ReactNode;
}> = ({
  title,
  passedCount,
  totalCount,
  scoreLabel = '',
  tone = 'hint',
  className = '',
  children,
}) => {
  const [openMobile, setOpenMobile] = useState(false);

  const hasNumericCounts =
    typeof passedCount === 'number' && typeof totalCount === 'number';
  const statusMeta = hasNumericCounts
    ? getCheckStatusMeta(passedCount, totalCount)
    : null;

  let resolvedLabel = statusMeta ? statusMeta.label : scoreLabel;
  let dotCls = statusMeta ? statusMeta.dotClass : '';
  let badgeCls = statusMeta ? statusMeta.pillClass : '';
  let headerBorderCls = statusMeta ? statusMeta.borderClass : 'border-[#e0937a]/30';
  let headerTopAccentCls =
    statusMeta?.tier === 'neutral'
      ? 'border-t-[#e0937a]/35'
      : statusMeta?.tier === 'positive'
        ? 'border-t-[#7ab093]/60'
        : 'border-t-[#e0937a]/60';

  if (!statusMeta) {
    let resolvedTone: 'neutral' | 'positive' | 'hint' | 'caution' = tone;
    const fractionMatch = scoreLabel.match(/^(\d+)\s*\/\s*(\d+)\s+(stark|erfüllt|offen)$/i);
    if (fractionMatch) {
      const m = getCheckStatusMeta(Number(fractionMatch[1]), Number(fractionMatch[2]));
      resolvedLabel = m.label;
      dotCls = m.dotClass;
      badgeCls = m.pillClass;
      headerBorderCls = m.borderClass;
      headerTopAccentCls =
        m.tier === 'neutral'
          ? 'border-t-[#e0937a]/35'
          : m.tier === 'positive'
            ? 'border-t-[#7ab093]/60'
            : 'border-t-[#e0937a]/60';
    } else {
      if (/^0\s+(stark|erfüllt)\b/i.test(scoreLabel)) {
        resolvedTone = 'neutral';
      }
      dotCls =
        resolvedTone === 'neutral'
          ? 'bg-[#efe7dd]/35'
          : resolvedTone === 'positive'
            ? STATUS_POSITIVE.dot
            : resolvedTone === 'caution'
              ? STATUS_CAUTION.dot
              : 'bg-[#e0937a]';
      badgeCls =
        resolvedTone === 'neutral'
          ? 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65'
          : resolvedTone === 'positive'
            ? STATUS_POSITIVE.pill
            : resolvedTone === 'caution'
              ? STATUS_CAUTION.pill
              : 'border-[#e0937a]/30 bg-[#e0937a]/[0.08] text-[#e0937a]';
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={openMobile}
        onClick={() => setOpenMobile((prev) => !prev)}
        className={`wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border ${headerBorderCls} border-t-2 ${headerTopAccentCls} bg-[#14110f] px-3 py-2 text-left transition hover:border-[#e0937a]/50 cursor-pointer`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls}`} />
          <span className="truncate text-[12px] font-semibold text-[#efe7dd]">
            {title}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap ${badgeCls}`}
          >
            {resolvedLabel}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
              openMobile ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
      <div className={openMobile ? 'mt-2 block' : 'hidden lg:block print:block'}>
        {children}
      </div>
    </div>
  );
};
