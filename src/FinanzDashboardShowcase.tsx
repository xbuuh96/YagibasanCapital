import React, { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

export interface FinanzDashboardShowcaseProps {
  onOpenDashboard: () => void;
  onOpenAudit: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const BENEFITS = [
  "Sofort frei nutzbar: Depot-Tracker, Kosten-Röntgen, Mieten vs. Eigenheim, Projektion & Ziel-Rechner sowie Vorabpauschale",
  "Aktuelle Kurse für ETFs, Aktien, Gold, Silber & Krypto – direkt abrufbar, ohne eigene Einrichtung",
  "Im Mentoring freigeschaltet: Lebensplan, Stresstest, Stellschrauben, Entnahme & Rente, FIFO & § 23 EStG, Vermächtnis sowie dein Regelblatt",
  "Sauberer PDF-Export: offene Bereiche sofort, alle 13 Bereiche vollständig im Mentoring",
  "Alle Eingaben bleiben lokal in deinem Browser gespeichert – ohne Login und ohne Weitergabe",
];

export const FinanzDashboardShowcase: React.FC<FinanzDashboardShowcaseProps> = ({
  onOpenDashboard,
  onOpenAudit,
}) => {
  const [isTouchPaused, setIsTouchPaused] = useState(false);

  return (
    <section
      id="finanz-dashboard"
      aria-labelledby="finanz-dashboard-heading"
      className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#1a1a1a] border-t border-[#e0937a]/15 py-11 md:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
    >
      <style>{`
        .yc-phone-viewport {
          --yc-scroll-end: -41.0%;
        }
        @media (min-width: 768px) {
          .yc-phone-viewport {
            --yc-scroll-end: -34.0%;
          }
        }
        @keyframes ycDashboardScreenScroll {
          0%, 14% {
            transform: translate3d(0, 0, 0);
          }
          86%, 100% {
            transform: translate3d(0, var(--yc-scroll-end), 0);
          }
        }
        .yc-real-screen-track {
          animation: ycDashboardScreenScroll 18s ease-in-out infinite alternate;
          will-change: transform;
        }
        .yc-phone-viewport:hover .yc-real-screen-track,
        .yc-phone-viewport:active .yc-real-screen-track,
        .yc-phone-viewport:focus-within .yc-real-screen-track,
        .yc-phone-viewport[data-touch-paused="true"] .yc-real-screen-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .yc-real-screen-track {
            animation: none;
          }
        }
      `}</style>

      {/* Dezenter Kupfer-Glow im Hintergrund */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_50%,rgba(224,147,122,0.12)_0%,transparent_55%)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 md:gap-12 lg:gap-16 items-center">
        {/* Mobil: Überschrift vor dem Smartphone-Rahmen */}
        <div className="md:hidden text-left">
          <p className="text-[#e0937a] text-xs font-bold tracking-[0.2em] uppercase mb-2">
            Dein Plan zum Durchklicken
          </p>
          <h3 className="font-serif-elegant font-normal text-[28px] tracking-[-0.02em] leading-[1.15] text-[#efe7dd]">
            Kein PDF, das verstaubt.{" "}
            <span className="inline-block font-serif-elegant font-normal italic bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2 -mb-2 pr-1.5 leading-[1.2]">
              Dein eigenes{" "}
              <span className="whitespace-nowrap">Finanz-Dashboard.</span>
            </span>
          </h3>
        </div>

        {/* Links (Desktop) / Mitte (Mobil): Echtes 02 Depot im kompakten Titan-iPhone-Rahmen */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-full bg-[#e0937a]/[0.18] blur-[65px] opacity-80"
            />

            <div
              onClick={onOpenDashboard}
              onTouchStart={() => setIsTouchPaused(true)}
              onTouchEnd={() => setIsTouchPaused(false)}
              onTouchCancel={() => setIsTouchPaused(false)}
              data-touch-paused={isTouchPaused ? "true" : "false"}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDashboard();
                }
              }}
              aria-label="Finanz-Dashboard Vorschau – klicken zum Öffnen"
              className="yc-phone-viewport group relative w-[268px] md:w-[296px] rounded-[2.4rem] md:rounded-[2.6rem] bg-gradient-to-b from-[#2a2725] via-[#151413] to-[#23201e] p-[8px] md:p-[9px] border border-[#e0937a]/25 shadow-[0_30px_80px_rgba(0,0,0,0.75),0_0_40px_rgba(224,147,122,0.16)] cursor-pointer transition-transform duration-500 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]"
            >
              {/* Feine Seitentasten */}
              <span
                aria-hidden="true"
                className="absolute -left-[2.5px] top-20 md:top-24 h-6 md:h-7 w-[2.5px] rounded-l bg-[#3a3532]"
              />
              <span
                aria-hidden="true"
                className="absolute -left-[2.5px] top-32 md:top-36 h-10 md:h-11 w-[2.5px] rounded-l bg-[#3a3532]"
              />
              <span
                aria-hidden="true"
                className="absolute -right-[2.5px] top-28 md:top-32 h-12 md:h-14 w-[2.5px] rounded-r bg-[#3a3532]"
              />

              {/* Display mit eigener fester Statuszeile (keine Überlagerung mit Inhalt) */}
              <div className="relative flex flex-col h-[448px] md:h-[550px] w-full overflow-hidden rounded-[1.95rem] md:rounded-[2.1rem] bg-[#111111] border border-white/10">
                <div className="relative z-20 flex shrink-0 h-[34px] md:h-[36px] items-center justify-between px-5 bg-[#0e0c0b] border-b border-white/[0.04] pointer-events-none">
                  <span className="text-[10px] font-semibold text-[#efe7dd]/90 tabular-nums">
                    09:41
                  </span>
                  <div className="h-[18px] md:h-[20px] w-[72px] md:w-[78px] rounded-full bg-black border border-white/10 flex items-center justify-end pr-2">
                    <span className="h-2 w-2 rounded-full bg-[#1f242c] ring-1 ring-white/10" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-3 rounded-[2px] border border-[#efe7dd]/60 bg-[#efe7dd]/80" />
                  </div>
                </div>

                {/* Einheitliche Auto-Scroll-Vorschau für Desktop & Mobil */}
                <div className="relative flex-1 overflow-hidden bg-[#0e0c0b]">
                  <img
                    src="/dashboard-preview.webp"
                    alt="Echte Ansicht von 02 Depot im Yagibasan Capital Finanz-Dashboard mit Beispielwerten"
                    className="yc-real-screen-track w-full h-auto block select-none pointer-events-none"
                    loading="eager"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 inset-x-0 h-8 md:h-10 bg-gradient-to-t from-[#0e0c0b]/90 via-[#0e0c0b]/40 to-transparent z-10 flex items-end justify-center pb-1.5 md:pb-2"
                  >
                    <span className="h-1 w-20 md:w-24 rounded-full bg-[#efe7dd]/25" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 md:mt-4 max-w-[270px] mx-auto text-center text-xs leading-relaxed text-[#cec6bc] font-normal">
            <span className="block">Echter Einblick in 02&nbsp;·&nbsp;Depot</span>
            <span className="block text-[#9b9389]">(Beispielwerte, jederzeit frei anpassbar)</span>
          </p>
        </div>

        {/* Rechts: Editorial Text & CTAs */}
        <div className="lg:col-span-7 text-left">
          <div className="hidden md:block">
            <p className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-3">
              Dein Plan zum Durchklicken
            </p>
            <h3
              id="finanz-dashboard-heading"
              className="font-serif-elegant font-normal text-3xl sm:text-4xl lg:text-[42px] tracking-[-0.02em] leading-[1.14] text-[#efe7dd] mb-5 sm:mb-6"
            >
              Kein PDF, das verstaubt.{" "}
              <span className="inline-block font-serif-elegant font-normal italic bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Dein eigenes{" "}
                <span className="whitespace-nowrap">Finanz-Dashboard.</span>
              </span>
            </h3>
          </div>
          <p className="text-sm sm:text-base md:text-lg text-[#d8d0c5] font-light leading-relaxed max-w-2xl mb-5 md:mb-8">
            Statt starrer Tabellen oder veralteter Dateien arbeitest du mit einem
            klaren Werkzeug, das deine Konten, dein Depot und deine langfristige
            Planung an einem Ort verbindet. Du kannst deine eigenen Zahlen sofort
            durchspielen oder das Dashboard später als gemeinsame Struktur im
            Mentoring nutzen.
          </p>

          <ul className="space-y-2.5 md:space-y-3.5 mb-6 md:mb-10">
            {BENEFITS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 text-sm sm:text-base text-[#efe7dd]/95 font-light leading-relaxed"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]">
                  <Check className="h-3 w-3 stroke-[2.8]" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#e0937a] text-[#1a1a1a] font-bold px-7 sm:px-8 py-3.5 shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-sm sm:text-base whitespace-nowrap"
            >
              <span>Dashboard kostenlos starten</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#e0937a]/55 bg-transparent text-[#efe7dd] font-semibold px-7 sm:px-8 py-3.5 hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e9a892] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-sm sm:text-base whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="w-4 h-4 shrink-0 opacity-85 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          <p className="mt-3 md:mt-4 text-xs text-[#c4bbb0] font-normal leading-relaxed">
            Kostenloser Direktstart im Browser · Allgemeine Finanzbildung, keine Anlageberatung.
          </p>
        </div>
      </div>
    </section>
  );
};

export default FinanzDashboardShowcase;
