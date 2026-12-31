import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Search } from 'lucide-react';

export interface DashboardDesktopHeaderProps {
  isPrivate: boolean;
  onTogglePrivacy: () => void;
  onOpenSearch: () => void;
  onBack: () => void;
  onOpenAudit: () => void;
}

/**
 * Isolierte Desktop-Navbar (>= 1024px) — 1:1 dieselbe Implementierung & Übergangsmechanik
 * wie in der Haupt-Website-Navbar (src/App.tsx), jedoch mit eigenem `isScrolled`-State,
 * damit beim Scrollen über die Schwelle nicht das gesamte FinanzDashboard neu rendert.
 */
export const DashboardDesktopHeader: React.FC<DashboardDesktopHeaderProps> = ({
  isPrivate,
  onTogglePrivacy,
  onOpenSearch,
  onBack,
  onOpenAudit,
}) => {
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled((prev) =>
        window.scrollY > 60 ? true : window.scrollY < 15 ? false : prev
      );
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

  return (
    <header
      data-desktop-navbar="true"
      className={`wb-no-print hidden lg:block fixed top-0 left-0 right-0 z-[100] pt-[env(safe-area-inset-top)] transition-[height,padding,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
        isScrolled
          ? 'bg-[#100d0b]/[0.92] backdrop-blur-md shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]'
          : 'bg-[#100d0b] border-b border-white/[0.04]'
      }`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent transition-opacity duration-300 motion-reduce:transition-none ${
          isScrolled ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* DESKTOP NAVBAR (ab lg: / 1024px) — Höhen & Logo-Übergang 1:1 aus src/App.tsx */}
      <div
        className={`mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 transition-[height,padding,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
          isScrolled ? 'h-16 lg:h-[72px]' : 'h-24 lg:h-28'
        }`}
      >
        {/* Links: Icon + HighRes Kupfer-Wortmarke (YAGIBASAN CAPITAL optisch auf Icon-Mittellinie) */}
        <button
          type="button"
          onClick={onBack}
          data-desktop-navbar-logo="true"
          className="flex items-center gap-2.5 lg:gap-3 shrink-0 group cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 rounded-lg"
          aria-label="Zurück zur Startseite"
        >
          <img
            src="/Icon_Verlauf_HighRes.png"
            alt="Yagibasan Capital Icon"
            className={`object-contain shrink-0 transition-[height,width] duration-300 ease-out motion-reduce:transition-none drop-shadow-[0_0_16px_rgba(224,147,122,0.36)] ${
              isScrolled ? 'h-8 w-8 lg:h-9 lg:w-9' : 'h-11 w-11 lg:h-12 lg:w-12'
            }`}
          />
          <span
            className={`relative block overflow-hidden shrink-0 transition-[height,width,transform] duration-300 ease-out motion-reduce:transition-none aspect-[2.765/1] ${
              isScrolled
                ? 'h-7 lg:h-[30px] translate-y-[5.5px]'
                : 'h-10 lg:h-[44px] translate-y-[8px]'
            }`}
          >
            <img
              src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
              alt="Yagibasan Capital"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[114.3%] max-w-none h-auto pointer-events-none select-none"
            />
          </span>
        </button>

        {/* Rechts: Werkzeug-Zone | Hairline-Divider | Navigation & CTA */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              data-desktop-search-trigger="true"
              aria-label="Schnellsuche öffnen (Strg+K)"
              className="inline-flex h-9 w-[190px] xl:w-[220px] items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 text-xs text-[#8a817c] hover:border-[#e0937a]/30 hover:bg-white/[0.04] hover:text-[#b8aea5] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#8a817c]" />
                <span className="truncate">Suchen…</span>
              </span>
              <kbd className="rounded border border-white/[0.08] bg-transparent px-1.5 py-0.5 font-sans text-[10px] font-medium leading-none text-[#8a817c]">
                {isMac ? '⌘K' : 'Strg K'}
              </kbd>
            </button>
            <button
              type="button"
              onClick={onTogglePrivacy}
              data-desktop-privacy-toggle="true"
              aria-pressed={isPrivate}
              aria-label={isPrivate ? 'Beträge wieder anzeigen' : 'Privatsphäre-Modus aktivieren'}
              title={isPrivate ? 'Beträge wieder anzeigen' : 'Beträge ausblenden (Privatsphäre)'}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                isPrivate
                  ? 'border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]'
                  : 'border-transparent bg-transparent text-[#9b928a] hover:border-white/[0.08] hover:bg-white/[0.04] hover:text-[#f4ede3]'
              }`}
            >
              {isPrivate ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <span aria-hidden="true" className="h-4 w-px bg-white/[0.10] mx-1 shrink-0" />

          <button
            type="button"
            onClick={onBack}
            title="Zurück zur Startseite"
            className="inline-flex h-9 items-center gap-1.5 px-1 text-xs font-medium text-[#b8aea5] hover:text-[#f4ede3] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 rounded-lg"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Startseite</span>
          </button>

          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#e0937a] px-4 text-xs font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition-[background-color,color] duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
          >
            <span>Kostenloses Erstgespräch</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
};
