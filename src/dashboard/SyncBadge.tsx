import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';

export type SyncBadgeMode = 'sync' | 'live' | 'manual';

export interface SyncBadgeProps {
  mode?: SyncBadgeMode;
  sourceLabel: string;
  valuePreview?: string;
  detail?: string;
  onReset?: () => void;
  onNavigate?: () => void;
  /** Auf engen mobilen Zeilen (< lg) als kompakter, tippbarer Punkt darstellen */
  compactOnMobile?: boolean;
  className?: string;
}

const POPOVER_MAX_WIDTH = 260;
const VIEWPORT_MARGIN = 12;

export const SyncBadge: React.FC<SyncBadgeProps> = ({
  mode = 'sync',
  sourceLabel,
  valuePreview,
  detail,
  onReset,
  onNavigate,
  compactOnMobile = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({ top: 0, left: 0, width: POPOVER_MAX_WIDTH, openUp: false });

  const popoverId = useId();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hoverTimerRef = useRef<number | null>(null);

  const updatePosition = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);

    const idealLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - width - VIEWPORT_MARGIN, idealLeft)
    );

    const approxHeight = detail || onReset || onNavigate ? 136 : 86;
    const spaceBelow = vh - rect.bottom;
    const openUp = spaceBelow < approxHeight + 16 && rect.top > approxHeight + 16;
    const top = openUp ? rect.top - 8 : rect.bottom + 8;

    setCoords({ top, left, width, openUp });
  }, [detail, onReset, onNavigate]);

  const openPopover = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    updatePosition();
    setIsOpen(true);
  }, [updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        btnRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleReflow = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const isHoverDevice = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const handleMouseEnter = () => {
    if (!isHoverDevice()) return;
    openPopover();
  };

  const handleMouseLeave = () => {
    if (!isHoverDevice()) return;
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => setIsOpen(false), 120);
  };

  const handleFocus = () => {
    openPopover();
  };

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    const next = e.relatedTarget as Node | null;
    if (
      next &&
      (btnRef.current?.contains(next) || popoverRef.current?.contains(next))
    ) {
      return;
    }
    setIsOpen(false);
  };

  const handleToggleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
    } else {
      openPopover();
    }
  };

  const badgeText =
    mode === 'live' ? 'Live-Sync' : mode === 'manual' ? 'Manuell' : 'Sync';

  const pillClasses =
    mode === 'manual'
      ? 'border-[#e0937a]/20 bg-[#15110e] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]/85'
      : mode === 'live'
        ? 'border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a] hover:border-[#e0937a]/55 hover:bg-[#e0937a]/15'
        : 'border-[#e0937a]/25 bg-[#e0937a]/[0.08] text-[#e0937a]/90 hover:border-[#e0937a]/50 hover:bg-[#e0937a]/15';

  const dotColor = mode === 'manual' ? 'bg-[#efe7dd]/45' : 'bg-[#e0937a]';

  const ariaLabel =
    mode === 'manual'
      ? `Manuell überschrieben · Quelle: ${sourceLabel}`
      : `Synchronisiert aus ${sourceLabel}`;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-sync-badge={mode}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? popoverId : undefined}
        onClick={handleToggleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={`wb-no-print inline-flex shrink-0 items-center justify-center align-middle cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#e0937a]/35 transition rounded-full ${
          compactOnMobile ? 'p-1.5 -m-1.5 lg:p-0 lg:m-0' : 'p-1 -m-1'
        } ${className}`}
      >
        {compactOnMobile && (
          <span
            aria-hidden="true"
            className={`lg:hidden h-2 w-2 rounded-full ${dotColor}`}
          />
        )}
        <span
          className={`${
            compactOnMobile ? 'hidden lg:inline-flex' : 'inline-flex'
          } items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-none whitespace-nowrap ${pillClasses}`}
        >
          {mode === 'live' && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0937a]"
            />
          )}
          <span>{badgeText}</span>
        </span>
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="tooltip"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onBlur={handleBlur}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${coords.width}px`,
              transform: coords.openUp ? 'translateY(-100%)' : 'translateY(0)',
            }}
            className="wb-no-print z-[300] max-w-[260px] rounded-xl border border-[#e0937a]/25 bg-[#161210] p-2.5 text-[11.5px] leading-snug text-[#efe7dd] shadow-[0_12px_32px_rgba(0,0,0,0.55)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#e0937a]">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`}
                />
                <span>
                  {mode === 'manual' ? 'Manuell überschrieben' : 'Datenquelle'}
                </span>
              </span>
              {valuePreview && (
                <span className="text-[11px] font-semibold text-[#f4ede3] tabular-nums whitespace-nowrap">
                  {valuePreview}
                </span>
              )}
            </div>

            <p className="font-medium text-[#efe7dd]">{sourceLabel}</p>

            {detail && (
              <p className="text-[11px] text-[#efe7dd]/70 leading-snug">
                {detail}
              </p>
            )}

            {(onReset || onNavigate) && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#e0937a]/15">
                {onReset && (
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setIsOpen(false);
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#f4ede3] transition cursor-pointer bg-transparent border-0 p-0 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" />
                    <span>Auf Live-Wert zurücksetzen</span>
                  </button>
                )}
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate();
                      setIsOpen(false);
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#f4ede3] transition cursor-pointer bg-transparent border-0 p-0 whitespace-nowrap"
                  >
                    <span>Zur Quelle</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </button>
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

export default SyncBadge;
