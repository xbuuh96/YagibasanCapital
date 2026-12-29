import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const FULL_LEGAL_NOTICE =
  'Modellrechnung zur allgemeinen Finanzbildung – ausdrücklich keine Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG oder § 34f/h GewO. Alle Eingaben bleiben lokal auf deinem Gerät gesichert.';

/**
 * Original-Marken-Lockup direkt aus public/ (512×512 Icon + Original-Wortmarke
 * im exakt selben Zuschnitt wie die Desktop-Navbar; public/logos/ enthält nur
 * optionale Ticker-Icons für den Portfolio-Tracker).
 */
const BrandWordmarkLockup: React.FC = () => (
  <div className="inline-flex items-center justify-center gap-2">
    <img
      src="/favicon.png"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      className="h-6 w-6 shrink-0 block object-contain drop-shadow-[0_0_8px_rgba(224,147,122,0.28)]"
    />
    <span className="relative top-[4px] block overflow-hidden shrink-0 aspect-[2.765/1] h-6 max-w-[220px]">
      <img
        src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
        alt="Yagibasan Capital"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[114.3%] max-w-none h-auto pointer-events-none select-none"
      />
    </span>
  </div>
);

export const MobileMiniBrandFooter: React.FC = () => {
  const [isLegalOpen, setIsLegalOpen] = useState(false);

  useEffect(() => {
    if (!isLegalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLegalOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [isLegalOpen]);

  return (
    <>
      <footer
        aria-label="Markenfußzeile und rechtliche Hinweise"
        className="wb-no-print lg:hidden print:hidden relative overflow-hidden mt-4 py-5 pb-6 text-center bg-[radial-gradient(ellipse_at_top,rgba(224,147,122,0.08),transparent_68%)]"
      >
        <div
          aria-hidden="true"
          className="w-16 h-px mx-auto mb-4 bg-gradient-to-r from-transparent via-[#e0937a]/65 to-transparent"
        />
        <BrandWordmarkLockup />
        <p className="mt-2.5 text-[9.5px] font-medium tracking-[0.28em] uppercase text-[#e0937a] [text-shadow:0_0_10px_rgba(224,147,122,0.28)]">
          Werte für Generationen
        </p>

        <p className="mt-2.5 mx-auto max-w-[330px] text-[10.5px] text-[#efe7dd]/45 leading-snug">
          Allgemeine Finanzbildung · Keine Anlage- oder Steuerberatung · Daten lokal.
        </p>

        <div className="mt-2 flex items-center justify-center gap-2.5 text-[11px] text-[#efe7dd]/65">
          <a
            href="#impressum"
            className="inline-flex min-h-[32px] items-center transition hover:text-[#e0937a] whitespace-nowrap"
          >
            Impressum
          </a>
          <span aria-hidden="true" className="text-[#e0937a]/40">
            ·
          </span>
          <a
            href="#datenschutz"
            className="inline-flex min-h-[32px] items-center transition hover:text-[#e0937a] whitespace-nowrap"
          >
            Datenschutz
          </a>
          <span aria-hidden="true" className="text-[#e0937a]/40">
            ·
          </span>
          <button
            type="button"
            onClick={() => setIsLegalOpen(true)}
            className="inline-flex min-h-[32px] items-center bg-transparent border-0 p-0 text-[11px] text-[#efe7dd]/65 transition hover:text-[#e0937a] cursor-pointer whitespace-nowrap"
          >
            Rechtlicher Hinweis
          </button>
        </div>
      </footer>

      {isLegalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="yc-legal-notice-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsLegalOpen(false);
            }}
            className="wb-no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="relative w-full max-w-md rounded-2xl border border-[#e0937a]/30 bg-[#181412] p-5 sm:p-6 shadow-[0_24px_56px_rgba(0,0,0,0.8)]">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3
                  id="yc-legal-notice-title"
                  className="font-serif-elegant text-lg font-semibold text-[#efe7dd]"
                >
                  Rechtlicher Hinweis
                </h3>
                <button
                  type="button"
                  onClick={() => setIsLegalOpen(false)}
                  aria-label="Rechtlichen Hinweis schließen"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#12100f] text-[#efe7dd]/70 transition hover:border-[#e0937a]/45 hover:text-[#e0937a] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-4 text-xs sm:text-[13px] leading-relaxed text-[#efe7dd]/80">
                {FULL_LEGAL_NOTICE}
              </p>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsLegalOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] transition hover:bg-[#e0937a] hover:text-[#141414] cursor-pointer"
                >
                  Verstanden
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default MobileMiniBrandFooter;
