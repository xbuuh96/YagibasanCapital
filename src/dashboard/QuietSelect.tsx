import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { MOBILE_SIDEBAR_BP_WIDTH } from './MobileTabHelpers';

export interface QuietSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
  separatorBefore?: boolean;
  accent?: boolean;
}

export interface QuietSelectProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: readonly QuietSelectOption[];
  label?: string;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
  title?: string;
  sheetTitle?: string;
  /** Kompaktere Variante für enge Filterzeilen (mind. 40px Desktop / 44px Mobil) */
  compact?: boolean;
  /** Horizontale Ausrichtung des Desktop-Popovers */
  align?: 'left' | 'right';
}

/**
 * Quiet-Luxury Ersatz für native <select>-Elemente:
 * - Einheitlich EIN feines ChevronDown-Icon (kein doppelter ▼ ⌄ Pfeil)
 * - Desktop (>= 1024px / lg): dunkles Espresso-Popover via Portal (z-[280]) mit Tastatur-Navigation
 * - Mobil (< 1024px / lg): elegantes Bottom-Sheet mit 48px-Zeilen & automatischer Schnellsuche ab > 8 Optionen
 */
export const QuietSelect: React.FC<QuietSelectProps> = ({
  id,
  value,
  onChange,
  options,
  label,
  placeholder = 'Bitte wählen …',
  searchable,
  disabled = false,
  className = '',
  triggerClassName = '',
  ariaLabel,
  title,
  sheetTitle,
  compact = false,
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH : false
  );
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const showSearch = typeof searchable === 'boolean' ? searchable : options.length > 8;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        opt.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const updatePopoverPosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const maxPanelH = 296;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;
    const desiredWidth = Math.max(rect.width, 220);
    const maxWidth = Math.min(desiredWidth, viewportW - 24);

    let left = align === 'right' ? rect.right - maxWidth : rect.left;
    if (left + maxWidth > viewportW - 12) left = viewportW - 12 - maxWidth;
    if (left < 12) left = 12;

    const availH = Math.max(150, Math.min(maxPanelH, openUpward ? spaceAbove : spaceBelow));

    const style: React.CSSProperties = {
      position: 'fixed',
      left,
      width: maxWidth,
      maxHeight: availH,
      zIndex: 280,
    };

    if (openUpward) {
      style.bottom = viewportH - rect.top + 6;
    } else {
      style.top = rect.bottom + 6;
    }

    setPopoverStyle(style);
  };

  useEffect(() => {
    if (!open) return;

    const checkVp = () => {
      const mobile = window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH;
      setIsMobile(mobile);
      if (!mobile) updatePopoverPosition();
    };

    checkVp();

    const activeIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlightedIdx(activeIdx >= 0 ? activeIdx : 0);

    const handleScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      checkVp();
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKey);

    const prevOverflow =
      window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH ? document.body.style.overflow : '';
    if (window.innerWidth < MOBILE_SIDEBAR_BP_WIDTH) {
      document.body.style.overflow = 'hidden';
    }

    // Aktiven Eintrag leicht innerhalb der Options-Liste in Sicht scrollen (ohne Seiten-Sprung!) & Suchfeld fokussieren (nur Desktop)
    requestAnimationFrame(() => {
      if (showSearch && window.innerWidth >= MOBILE_SIDEBAR_BP_WIDTH) {
        searchInputRef.current?.focus({ preventScroll: true });
      }
      const listEl = listRef.current;
      const activeEl = listEl?.querySelector<HTMLElement>('[data-selected="true"]');
      if (listEl && activeEl) {
        const top = activeEl.offsetTop;
        const bottom = top + activeEl.offsetHeight;
        if (top < listEl.scrollTop) {
          listEl.scrollTop = top;
        } else if (bottom > listEl.scrollTop + listEl.clientHeight) {
          listEl.scrollTop = bottom - listEl.clientHeight;
        }
      }
    });

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKey);
      if (prevOverflow !== '') {
        document.body.style.overflow = prevOverflow;
      } else if (document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }
    };
  }, [open, options, value, showSearch, align]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const handleSelect = (opt: QuietSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      let next = highlightedIdx;
      for (let i = 0; i < filteredOptions.length; i++) {
        next = (next + 1) % filteredOptions.length;
        if (!filteredOptions[next].disabled) break;
      }
      setHighlightedIdx(next);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-idx="${next}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      let next = highlightedIdx < 0 ? 0 : highlightedIdx;
      for (let i = 0; i < filteredOptions.length; i++) {
        next = (next - 1 + filteredOptions.length) % filteredOptions.length;
        if (!filteredOptions[next].disabled) break;
      }
      setHighlightedIdx(next);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-idx="${next}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIdx];
      if (target && !target.disabled) handleSelect(target);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  const resolvedTitle = sheetTitle ?? label ?? ariaLabel ?? 'Auswahl';

  const renderOptions = (mobileLayout: boolean) => (
    <div
      ref={listRef}
      role="listbox"
      aria-label={resolvedTitle}
      className="flex-1 overflow-y-auto overscroll-contain p-1.5"
    >
      {filteredOptions.length === 0 ? (
        <p className="px-3 py-5 text-center text-xs text-[#efe7dd]/50">
          Kein Treffer für „{query}“
        </p>
      ) : (
        filteredOptions.map((opt, idx) => {
          const isSelected = opt.value === value;
          const isHighlighted = !mobileLayout && idx === highlightedIdx;
          return (
            <React.Fragment key={opt.value}>
              {opt.separatorBefore && (
                <div
                  aria-hidden="true"
                  className="my-1 border-t border-white/[0.08]"
                />
              )}
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? 'true' : 'false'}
                data-idx={idx}
                disabled={opt.disabled}
                onMouseEnter={() => {
                  if (!mobileLayout) setHighlightedIdx(idx);
                }}
                onClick={() => handleSelect(opt)}
                className={`w-full rounded-xl px-3 flex items-center justify-between gap-3 text-left transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                  mobileLayout ? 'min-h-[48px] py-2.5 text-[14px]' : 'min-h-[38px] py-2 text-[13px]'
                } ${
                  opt.accent
                    ? 'text-[#e0937a] font-semibold hover:bg-[#e0937a]/[0.10]'
                    : isSelected
                      ? 'bg-[#e0937a]/[0.14] text-[#e0937a] font-semibold'
                      : isHighlighted
                        ? 'bg-white/[0.06] text-[#f4ede3]'
                        : 'text-[#f4ede3]/90 hover:bg-white/[0.05]'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate leading-snug">{opt.label}</span>
                  {opt.sublabel && (
                    <span
                      className={`mt-0.5 block truncate text-[11px] leading-tight ${
                        isSelected ? 'text-[#e0937a]/80 font-normal' : 'text-[#efe7dd]/50'
                      }`}
                    >
                      {opt.sublabel}
                    </span>
                  )}
                </span>
                {isSelected && !opt.accent && <Check className="h-4 w-4 shrink-0 text-[#e0937a]" />}
              </button>
            </React.Fragment>
          );
        })
      )}
    </div>
  );

  const panelContent: React.ReactNode =
    open && typeof document !== 'undefined'
      ? (createPortal(
          isMobile ? (
            <div
              className="wb-no-print fixed inset-0 z-[280] flex items-end bg-black/70 backdrop-blur-[2px]"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setOpen(false);
                  triggerRef.current?.focus({ preventScroll: true });
                }
              }}
            >
              <div
                ref={popoverRef}
                role="dialog"
                aria-modal="true"
                aria-label={resolvedTitle}
                className="w-full max-h-[72vh] flex flex-col rounded-t-3xl border-t border-[#e0937a]/30 bg-[#181412] text-[#f4ede3] shadow-[0_-18px_48px_rgba(0,0,0,0.75)] pb-[env(safe-area-inset-bottom)]"
                onKeyDown={handleKeyDown}
              >
                <div className="shrink-0 pt-2.5 pb-2 px-4 border-b border-white/[0.08]">
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#f4ede3] truncate">
                      {resolvedTitle}
                    </span>
                    <button
                      type="button"
                      aria-label="Auswahl schließen"
                      onClick={() => {
                        setOpen(false);
                        triggerRef.current?.focus({ preventScroll: true });
                      }}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#14110f] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {showSearch && (
                    <div className="relative mt-2.5">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#efe7dd]/45" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setHighlightedIdx(0);
                        }}
                        placeholder="Suchen …"
                        className="w-full min-h-[42px] rounded-xl border border-white/[0.12] bg-[#14110f] pl-9 pr-3 text-[13px] text-[#f4ede3] placeholder:text-[#efe7dd]/40 focus:border-[#e0937a]/60 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {renderOptions(true)}
              </div>
            </div>
          ) : (
            <div
              ref={popoverRef}
              style={popoverStyle}
              className="wb-no-print flex flex-col overflow-hidden rounded-xl border border-[#e0937a]/30 bg-[#181412] text-[#f4ede3] shadow-[0_18px_42px_rgba(0,0,0,0.65)]"
              onKeyDown={handleKeyDown}
            >
              {showSearch && (
                <div className="shrink-0 p-2 border-b border-white/[0.08]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#efe7dd]/45" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setHighlightedIdx(0);
                      }}
                      placeholder="Suchen …"
                      className="w-full h-9 rounded-lg border border-white/[0.12] bg-[#14110f] pl-8 pr-2.5 text-xs text-[#f4ede3] placeholder:text-[#efe7dd]/40 focus:border-[#e0937a]/60 focus:outline-none"
                    />
                  </div>
                </div>
              )}
              {renderOptions(false)}
            </div>
          ),
          document.body
        ) as unknown as React.ReactNode)
      : null;

  return (
    <div className={`min-w-0 ${className}`}>
      {label ? (
        <label
          htmlFor={id}
          className="block text-[11px] font-medium text-[#efe7dd]/70 mb-1 truncate"
        >
          {label}
        </label>
      ) : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title ?? selectedOption?.label}
        aria-label={ariaLabel ?? label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className={`w-full inline-flex items-center justify-between gap-2 rounded-xl border bg-[#14110f] px-3 text-left text-[#f4ede3] transition cursor-pointer focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
          compact ? 'min-h-[44px] h-11 lg:min-h-[38px] lg:h-[38px] text-xs' : 'min-h-[44px] h-11 text-[13px]'
        } ${
          open
            ? 'border-[#e0937a]/60 ring-1 ring-[#e0937a]/25'
            : 'border-white/[0.12] hover:border-[#e0937a]/40'
        } ${triggerClassName}`}
      >
        <span
          className={`min-w-0 flex-1 truncate tabular-nums ${
            selectedOption ? 'text-[#f4ede3]' : 'text-[#efe7dd]/45'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#e0937a]/85 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {panelContent}
    </div>
  );
};
