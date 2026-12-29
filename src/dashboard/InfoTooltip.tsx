import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export interface InfoTooltipProps {
  title: string;
  text: string;
  /** Optionales aria-label (Standard: "Info zu {title}") */
  ariaLabel?: string;
}

const TOOLTIP_MAX_WIDTH = 276;
const VIEWPORT_MARGIN = 12;

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  text,
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({ top: 0, left: 0, width: TOOLTIP_MAX_WIDTH, openUp: false });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hoverTimerRef = useRef<number | null>(null);

  const updatePosition = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(TOOLTIP_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);

    const idealLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - width - VIEWPORT_MARGIN, idealLeft)
    );

    const approxHeight = 120;
    const spaceBelow = vh - rect.bottom;
    const openUp = spaceBelow < approxHeight + 16 && rect.top > approxHeight + 16;
    const top = openUp ? rect.top - 8 : rect.bottom + 8;

    setCoords({ top, left, width, openUp });
  }, []);

  const openPopover = useCallback(() => {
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
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    openPopover();
  };

  const handleMouseLeave = () => {
    if (!isHoverDevice()) return;
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => setIsOpen(false), 120);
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

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-info-tooltip="true"
        aria-label={ariaLabel ?? `Info zu ${title}`}
        aria-expanded={isOpen}
        onClick={handleToggleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="wb-no-print inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.06] text-[#e0937a] hover:border-[#e0937a] hover:bg-[#e0937a]/15 focus:outline-none focus:ring-2 focus:ring-[#e0937a]/35 transition cursor-pointer align-middle"
      >
        <Info className="h-3 w-3" />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={title}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${coords.width}px`,
              transform: coords.openUp ? 'translateY(-100%)' : 'translateY(0)',
            }}
            className="wb-no-print z-[300] rounded-xl border border-[#e0937a]/35 bg-[#161413] p-3 text-xs leading-relaxed text-[#efe7dd]/90 shadow-[0_16px_40px_rgba(0,0,0,0.85)]"
          >
            <p className="font-semibold text-[#e0937a] mb-1">{title}</p>
            <p className="text-[#efe7dd]/85 font-normal">{text}</p>
          </div>,
          document.body
        )}
    </>
  );
};

export default InfoTooltip;
