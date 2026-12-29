import React from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";

export interface FinanzDashboardShowcaseProps {
  onOpenDashboard: () => void;
  onOpenAudit: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const BENEFITS = [
  "Vermögensstruktur, Sparquote & Zinseszins-Crossover auf einen Blick",
  "Einstiegsplan in Tranchen (Sofort bis 24 Monate)",
  "Stresstest & feste Verhaltensregel für schwache Marktphasen",
  "Kaufkraft-Projektion in 3 Szenarien (Vorsichtig bis Optimistisch)",
  "Eigene Aufteilung testen – Änderungen bleiben lokal auf deinem Gerät",
];

const PREVIEW_BLOCKS = [
  { label: "Welt-ETF Kern", pct: 50, amount: "15.000 €", color: "#e0937a" },
  { label: "Notgroschen", pct: 15, amount: "4.500 €", color: "#efe7dd" },
  { label: "Cashflow", pct: 15, amount: "4.500 €", color: "#c07a63" },
  { label: "Reserve", pct: 10, amount: "3.000 €", color: "#b8b0a5" },
  { label: "Satelliten", pct: 10, amount: "3.000 €", color: "#c5a059" },
];

const PREVIEW_BARS = [18, 30, 42, 54, 65, 76, 86, 94];

export const FinanzDashboardShowcase: React.FC<FinanzDashboardShowcaseProps> = ({
  onOpenDashboard,
  onOpenAudit,
}) => {
  const donutR = 34;
  const donutC = 2 * Math.PI * donutR;
  let offsetAcc = 0;

  return (
    <section
      id="finanz-dashboard"
      aria-labelledby="finanz-dashboard-heading"
      className="scroll-mt-24 relative bg-[#1a1a1a] border-t border-[#e0937a]/15 py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
    >
      <style>{`
        @keyframes ycDashboardAutoScroll {
          0%, 10% {
            transform: translate3d(0, 0, 0);
          }
          90%, 100% {
            transform: translate3d(0, -48%, 0);
          }
        }
        .yc-phone-scroll-track {
          animation: ycDashboardAutoScroll 22s ease-in-out infinite alternate;
          will-change: transform;
        }
        .yc-phone-viewport:hover .yc-phone-scroll-track,
        .yc-phone-viewport:active .yc-phone-scroll-track,
        .yc-phone-viewport:focus-within .yc-phone-scroll-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .yc-phone-scroll-track {
            animation: none;
          }
        }
      `}</style>

      {/* Dezenter Kupfer-Glow im Hintergrund */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_50%,rgba(224,147,122,0.12)_0%,transparent_55%)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Links: Animiertes iPhone-Mockup */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative">
            {/* Hintergrund-Glow hinter dem iPhone */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-full bg-[#e0937a]/[0.18] blur-[65px] opacity-80"
            />

            {/* Titan-Gehäuse */}
            <div
              onClick={onOpenDashboard}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDashboard();
                }
              }}
              aria-label="Finanz-Dashboard Vorschau – klicken zum Öffnen"
              className="yc-phone-viewport group relative w-[274px] sm:w-[296px] rounded-[2.6rem] bg-gradient-to-b from-[#2a2725] via-[#151413] to-[#23201e] p-[9px] border border-[#e0937a]/25 shadow-[0_30px_80px_rgba(0,0,0,0.75),0_0_40px_rgba(224,147,122,0.16)] cursor-pointer transition-transform duration-500 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]"
            >
              {/* Feine Seitentasten */}
              <span
                aria-hidden="true"
                className="absolute -left-[2.5px] top-24 h-7 w-[2.5px] rounded-l bg-[#3a3532]"
              />
              <span
                aria-hidden="true"
                className="absolute -left-[2.5px] top-36 h-11 w-[2.5px] rounded-l bg-[#3a3532]"
              />
              <span
                aria-hidden="true"
                className="absolute -right-[2.5px] top-32 h-14 w-[2.5px] rounded-r bg-[#3a3532]"
              />

              {/* Display */}
              <div className="relative h-[520px] sm:h-[550px] w-full overflow-hidden rounded-[2.1rem] bg-[#0e0e0e] border border-white/10">
                {/* Status Bar + Dynamic Island */}
                <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-5 pt-2.5 pb-1.5 bg-gradient-to-b from-[#0e0e0e] via-[#0e0e0e]/95 to-transparent pointer-events-none">
                  <span className="text-[10px] font-semibold text-[#efe7dd]/90 tabular-nums">
                    09:41
                  </span>
                  <div className="h-[22px] w-[82px] rounded-full bg-black border border-white/10 flex items-center justify-end pr-2">
                    <span className="h-2 w-2 rounded-full bg-[#1f242c] ring-1 ring-white/10" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-3 rounded-[2px] border border-[#efe7dd]/60 bg-[#efe7dd]/80" />
                  </div>
                </div>

                {/* Auto-Scroll Container */}
                <div className="yc-phone-scroll-track px-3.5 pt-11 pb-10 space-y-3">
                  {/* Mini Header */}
                  <div className="rounded-xl border border-[#e0937a]/20 bg-gradient-to-b from-[#1b1715] to-[#121212] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                        Finanz-Dashboard
                      </span>
                      <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-1.5 py-0.5 text-[7px] font-semibold text-[#e0937a]">
                        Lokal
                      </span>
                    </div>
                    <p className="mt-1 font-serif-elegant text-[14px] font-bold leading-tight text-[#efe7dd]">
                      Dein Vermögens-Bauplan
                    </p>
                    <p className="mt-0.5 text-[8.5px] text-neutral-400">
                      Klar strukturiert · 6 Bereiche live
                    </p>
                  </div>

                  {/* Mini KPI-Paar */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/10 bg-[#151515] p-2.5">
                      <p className="text-[7.5px] uppercase tracking-wider text-neutral-400">
                        Gesamtvermögen
                      </p>
                      <p className="mt-0.5 font-serif-elegant text-[15px] font-bold text-[#efe7dd] tabular-nums">
                        30.000 €
                      </p>
                      <p className="text-[7.5px] text-neutral-500 tabular-nums">
                        Ziel: 500.000 €
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e0937a]/25 bg-gradient-to-br from-[#1b1512] to-[#141414] p-2.5">
                      <p className="text-[7.5px] uppercase tracking-wider text-neutral-400">
                        Sparquote
                      </p>
                      <p className="mt-0.5 font-serif-elegant text-[15px] font-bold text-[#e0937a] tabular-nums">
                        16,7 %
                      </p>
                      <p className="text-[7.5px] text-neutral-400 tabular-nums">
                        500 € / Monat
                      </p>
                    </div>
                  </div>

                  {/* Crossover Mini-Banner */}
                  <div className="flex items-center gap-2 rounded-xl border border-[#e0937a]/25 bg-[#171311] px-2.5 py-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/15 text-[#e0937a]">
                      <Sparkles className="h-3 w-3" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                        Zinseszins-Crossover
                      </p>
                      <p className="text-[8.5px] text-[#efe7dd] tabular-nums leading-snug">
                        Ab <span className="font-semibold text-[#e0937a]">Jahr 14</span> übersteigen Erträge deine Einzahlungen.
                      </p>
                    </div>
                  </div>

                  {/* Kupfer-Donut Vorschau */}
                  <div className="rounded-xl border border-white/10 bg-[#141414] p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[8.5px] font-semibold uppercase tracking-wider text-[#efe7dd]">
                        Vermögensstruktur
                      </span>
                      <span className="text-[7.5px] font-semibold text-[#e0937a] tabular-nums">
                        100 %
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="relative h-[88px] w-[88px] shrink-0">
                        <svg
                          viewBox="0 0 90 90"
                          className="h-full w-full -rotate-90 drop-shadow-[0_0_12px_rgba(224,147,122,0.22)]"
                        >
                          <circle
                            cx="45"
                            cy="45"
                            r={donutR}
                            fill="none"
                            stroke="#222"
                            strokeWidth="8"
                          />
                          {PREVIEW_BLOCKS.map((b) => {
                            const frac = b.pct / 100;
                            const len = Math.max(0, frac * donutC - 1.4);
                            const dashOffset = -offsetAcc * donutC;
                            offsetAcc += frac;
                            return (
                              <circle
                                key={b.label}
                                cx="45"
                                cy="45"
                                r={donutR}
                                fill="none"
                                stroke={b.color}
                                strokeWidth="8"
                                strokeDasharray={`${len} ${donutC}`}
                                strokeDashoffset={dashOffset}
                              />
                            );
                          })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="text-[6.5px] uppercase tracking-wider text-neutral-400">
                            Welt-ETF
                          </span>
                          <span className="font-serif-elegant text-[11px] font-bold text-[#efe7dd] tabular-nums leading-tight">
                            50 %
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-[7px] font-semibold uppercase tracking-wider text-[#e0937a]">
                          Die Bausteine
                        </p>
                        {PREVIEW_BLOCKS.map((b) => (
                          <div
                            key={b.label}
                            className="flex items-center justify-between gap-1 text-[8px] tabular-nums"
                          >
                            <span className="flex items-center gap-1.5 min-w-0 text-neutral-300">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: b.color }}
                              />
                              <span className="truncate">{b.label}</span>
                            </span>
                            <span className="shrink-0 whitespace-nowrap font-semibold text-[#e0937a]">
                              {b.pct} %
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Bausteine Detail-Listen-Vorschau */}
                  <div className="rounded-xl border border-white/10 bg-[#141414] p-2.5 space-y-1.5">
                    <p className="px-1 text-[8px] font-semibold uppercase tracking-wider text-neutral-400">
                      Die Bausteine · Betrag
                    </p>
                    {PREVIEW_BLOCKS.slice(0, 4).map((b) => (
                      <div
                        key={`row-${b.label}`}
                        className="flex items-center justify-between rounded-lg border border-white/5 bg-[#0c0c0c] px-2.5 py-1.5 text-[8.5px]"
                      >
                        <span className="flex items-center gap-1.5 text-[#efe7dd] min-w-0">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: b.color }}
                          />
                          <span className="truncate">{b.label}</span>
                        </span>
                        <span className="tabular-nums text-neutral-300 font-medium shrink-0">
                          {b.amount}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Einstiegsplan-Balken */}
                  <div className="rounded-xl border border-white/10 bg-[#141414] p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[8.5px] font-semibold uppercase tracking-wider text-[#efe7dd]">
                        Einstiegsplan · 12 Mon.
                      </span>
                      <span className="text-[7.5px] text-[#e0937a] tabular-nums">
                        1.875 € / Mt.
                      </span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5 items-end h-[58px]">
                      {PREVIEW_BARS.map((pct, i) => (
                        <div
                          key={i}
                          className="h-full flex flex-col justify-end rounded-[2px] overflow-hidden bg-[#efe7dd]/20"
                        >
                          <div
                            className="w-full rounded-t-[2px] bg-gradient-to-t from-[#c07a63] to-[#e0937a]"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[7px] text-neutral-500">
                      <span>Monat 1</span>
                      <span>Investiert vs. Reserve</span>
                      <span>Monat 12</span>
                    </div>
                  </div>

                  {/* Projektions-Kurve */}
                  <div className="rounded-xl border border-[#e0937a]/20 bg-[#141414] p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[8.5px] font-semibold uppercase tracking-wider text-[#efe7dd]">
                        Projektion · 3 Szenarien
                      </span>
                      <span className="text-[7.5px] font-semibold text-[#e0937a] tabular-nums">
                        26 Jahre
                      </span>
                    </div>
                    <svg viewBox="0 0 220 82" className="w-full h-auto">
                      <line
                        x1="0"
                        x2="220"
                        y1="20"
                        y2="20"
                        stroke="rgba(239,231,221,0.45)"
                        strokeDasharray="4 3"
                        strokeWidth="1"
                      />
                      <path
                        d="M 4 74 Q 80 62 216 40"
                        fill="none"
                        stroke="rgba(239,231,221,0.4)"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M 4 74 Q 86 56 216 20"
                        fill="none"
                        stroke="#e0937a"
                        strokeWidth="2.4"
                      />
                      <path
                        d="M 4 74 Q 90 48 216 6"
                        fill="none"
                        stroke="#c5a059"
                        strokeWidth="1.6"
                      />
                      <circle
                        cx="216"
                        cy="20"
                        r="3.2"
                        fill="#efe7dd"
                        stroke="#e0937a"
                        strokeWidth="1.5"
                      />
                    </svg>
                    <div className="mt-1.5 flex items-center justify-between text-[7.5px] tabular-nums">
                      <span className="text-neutral-400">Vorsichtig</span>
                      <span className="text-[#e0937a] font-semibold">Plan</span>
                      <span className="text-[#c5a059]">Optimistisch</span>
                    </div>
                  </div>
                </div>

                {/* Feiner Fade oben & unten */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-12 bg-gradient-to-b from-[#0e0e0e] via-[#0e0e0e]/60 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 inset-x-0 h-14 bg-gradient-to-t from-[#0e0e0e] via-[#0e0e0e]/75 to-transparent z-10 flex items-end justify-center pb-2"
                >
                  <span className="h-1 w-24 rounded-full bg-[#efe7dd]/25" />
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-gray-300/90 font-normal">
            Beispielhafte Vorschau · Zahlen frei anpassbar
          </p>
        </div>

        {/* Rechts: Editorial Text & CTAs */}
        <div className="lg:col-span-7 text-left">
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
          <p className="text-sm sm:text-base md:text-lg text-gray-300 font-light leading-relaxed max-w-2xl mb-7 sm:mb-8">
            Statt starrer Tabellen oder veralteter Dateien bekommst du ein
            übersichtliches Arbeitswerkzeug für deinen Aufbau. Alle Eingaben
            bleiben ausschließlich lokal in deinem Browser – ohne Account und
            ohne Weitergabe. Du kannst deine Zahlen direkt selbst durchspielen
            oder das Dashboard als klare Struktur für unser 1:1 Mentoring
            nutzen.
          </p>

          <ul className="space-y-3 sm:space-y-3.5 mb-8 sm:mb-10">
            {BENEFITS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 text-sm sm:text-base text-[#efe7dd]/90 font-light leading-relaxed"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]">
                  <Check className="h-3 w-3 stroke-[2.8]" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col sm:flex-row gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="group inline-flex min-h-[48px] items-center justify-center gap-2.5 bg-[#e0937a] text-[#1a1a1a] font-bold px-7 sm:px-8 py-3.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(224,147,122,0.5)] transition-all duration-300 cursor-pointer text-sm sm:text-base whitespace-nowrap"
            >
              <span>Dashboard öffnen</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 border-2 border-[#e0937a]/60 bg-transparent text-[#efe7dd] font-bold px-7 sm:px-8 py-3.5 rounded-sm hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e0937a] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer text-sm sm:text-base whitespace-nowrap"
            >
              Kostenloses Erstgespräch
            </button>
          </div>

          <p className="mt-4 text-xs text-gray-300/90 font-normal leading-relaxed">
            Ohne Login · Keine Weitergabe deiner Eingaben · Allgemeine
            Finanzbildung, keine Anlageberatung.
          </p>
        </div>
      </div>
    </section>
  );
};

export default FinanzDashboardShowcase;
