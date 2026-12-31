import React from "react";
import { MapPin, Mail, Phone, Smartphone } from "lucide-react";

export interface SiteFooterProps {
  onBeforeLegalNavigate?: () => void;
  onOpenCookieSettings: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenInstallApp?: () => void;
  className?: string;
}

const InstagramGlyph: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

export const SiteFooter: React.FC<SiteFooterProps> = ({
  onBeforeLegalNavigate,
  onOpenCookieSettings,
  onOpenInstallApp,
  className = "",
}) => {
  return (
    <footer
      className={`bg-[#0a0a0a] border-t border-white/5 py-12 px-5 sm:px-6 md:px-12 lg:px-24 text-center relative overflow-hidden ${className}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(224,147,122,0.1)_0%,transparent_50%)] pointer-events-none"></div>
      <div className="relative z-10 max-w-7xl mx-auto flex flex-col gap-10 sm:gap-12">
        <div className="flex justify-center pb-6 sm:pb-8 border-b border-white/5">
          <h2 className="text-[#e0937a] font-bold tracking-[0.6em] sm:tracking-[0.8em] uppercase text-xs sm:text-sm md:text-xl drop-shadow-[0_0_15px_rgba(224,147,122,0.5)]">
            Werte für Generationen
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[0.8fr_1.2fr_1fr_1.2fr] gap-10 sm:gap-12 text-left">
          <div className="flex justify-center lg:justify-start">
            <img
              src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png"
              alt="Yagibasan Capital Logo"
              className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 object-contain drop-shadow-[0_0_20px_rgba(224,147,122,0.15)] hover:scale-105 transition-transform cursor-pointer opacity-80 hover:opacity-100"
            />
          </div>
          <div className="flex flex-col gap-4 sm:gap-5 pl-8 sm:pl-12 lg:pl-8 mx-auto md:mx-0 w-fit md:w-auto">
            <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-full max-w-[200px]">
              Kontakt
            </h4>
            <div className="flex items-start gap-3 sm:gap-4 group cursor-pointer relative -ml-10 sm:-ml-12">
              <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="pt-1 text-sm sm:text-base">
                <p className="text-[#c9c1b7] font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">
                  Yagibasan Capital
                </p>
                <p className="text-[#c9c1b7] font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">
                  Untere Wiesenstraße 30
                </p>
                <p className="text-[#c9c1b7] font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">
                  57271 Hilchenbach
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 group cursor-pointer mt-1 relative -ml-10 sm:-ml-12">
              <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <a
                href="mailto:office@yagibasan-capital.de"
                className="text-[#c9c1b7] font-light group-hover:text-[#e0937a] transition-colors whitespace-nowrap text-sm sm:text-base"
              >
                office@yagibasan-capital.de
              </a>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 group cursor-pointer mt-1 relative -ml-10 sm:-ml-12">
              <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <a
                href="tel:015753698917"
                className="text-[#c9c1b7] font-light group-hover:text-[#e0937a] transition-colors whitespace-nowrap text-sm sm:text-base"
              >
                0157 53 69 89 17
              </a>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 group cursor-pointer mt-1 relative -ml-10 sm:-ml-12">
              <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                <InstagramGlyph className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <a
                href="https://www.instagram.com/yagibasancapital/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#c9c1b7] font-light group-hover:text-[#e0937a] transition-colors whitespace-nowrap text-sm sm:text-base"
              >
                @yagibasancapital
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:gap-3.5 text-center md:text-left items-center md:items-start">
            <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-fit">
              Direkt &amp; Rechtliches
            </h4>
            <a
              href="#dashboard"
              className="py-0.5 text-[#e9a892] text-sm sm:text-base font-medium hover:text-[#f3c1ae] md:hover:translate-x-1 transition-all"
            >
              Finanz-Dashboard
            </a>
            <a
              href="#budgetplaner"
              className="py-0.5 text-[#c9c1b7] text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all"
            >
              Budgetplaner
            </a>
            <div aria-hidden="true" className="w-16 h-px bg-white/10 my-0.5" />
            <a
              href="#impressum"
              onClick={onBeforeLegalNavigate}
              className="py-0.5 text-[#c9c1b7] text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all"
            >
              Impressum
            </a>
            <a
              href="#datenschutz"
              onClick={onBeforeLegalNavigate}
              className="py-0.5 text-[#c9c1b7] text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all"
            >
              Datenschutzerklärung
            </a>
            <button
              type="button"
              onClick={onOpenCookieSettings}
              className="py-0.5 text-[#c9c1b7] text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all cursor-pointer bg-transparent border-0 p-0 text-center md:text-left"
            >
              Cookie-Einstellungen
            </button>
            {onOpenInstallApp && (
              <button
                type="button"
                onClick={onOpenInstallApp}
                className="py-0.5 inline-flex items-center gap-1.5 text-[#c9c1b7] text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all cursor-pointer bg-transparent border-0 p-0 text-center md:text-left"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/85" />
                <span>Als App nutzen</span>
              </button>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:gap-4 text-center md:text-left items-center md:items-start">
            <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-fit">
              Hinweis
            </h4>
            <p className="text-[#c9c1b7] font-light text-xs sm:text-sm leading-relaxed max-w-sm">
              Die Inhalte dieser Website dienen ausschließlich der allgemeinen Information und stellen ausdrücklich keine Anlageberatung dar. Ein verbindlicher Mentoring-Vertrag kommt erst nach einem persönlichen Erstgespräch zustande.
            </p>
          </div>
        </div>
      </div>
      <div className="mt-12 sm:mt-16 text-[10.5px] sm:text-xs text-[#c4bbb0] relative z-10 border-t border-white/10 pt-6 sm:pt-8 font-light text-center max-w-4xl mx-auto leading-relaxed">
        Keine Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG und der GewO (§ 34f/h).
        <br />
        <br />© {new Date().getFullYear()} Burak Yagibasan. Alle Rechte vorbehalten.
      </div>
    </footer>
  );
};

export default SiteFooter;
