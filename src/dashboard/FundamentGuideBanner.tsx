import React, { useState } from 'react';
import {
  X,
  Compass,
  Layers,
  ShieldCheck,
  Calendar,
  Wallet,
  TrendingUp,
  Clock,
  ReceiptText,
  Scale,
  Home,
  SlidersHorizontal,
  Activity,
  FileText,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';

export interface TabGuideStep {
  label: string;
  text: string;
  icon: LucideIcon;
}

export interface TabGuideConfig {
  title: string;
  subtitle: string;
  steps: TabGuideStep[];
}

export const TAB_GUIDES: Partial<Record<DashboardTabId, TabGuideConfig>> = {
  fundament: {
    title: '60-Sekunden-Start',
    subtitle: 'So richtest du dein Fundament in drei ruhigen Schritten ein:',
    steps: [
      {
        label: '1. Basisdaten & Ziel',
        text: 'Alter, Nettoeinkommen, Notgroschen-Ziel und monatliche Sparrate eintragen.',
        icon: Compass,
      },
      {
        label: '2. Assets & Schulden pflegen',
        text: 'Konten, Investitions-Reserve und ggf. Kredite eintragen — Wertpapiere pflegst du im Bereich 02 · Depot.',
        icon: Layers,
      },
      {
        label: '3. Fundament-Check & Verlauf',
        text: 'Die 6 Risiko-Checks prüfen und deinen Stand einmal im Monat festhalten.',
        icon: ShieldCheck,
      },
    ],
  },
  einstieg: {
    title: 'Einstiegs-Anleitung',
    subtitle: 'In drei ruhigen Schritten vom geparkten Kapital in den Markt:',
    steps: [
      {
        label: '1. Startkapital & Ziel-Assets wählen',
        text: 'Inv.-Reserve, freien Betrag oder Vermögen ohne Notgroschen und aktive Assets festlegen.',
        icon: Wallet,
      },
      {
        label: '2. Einmal vs. Tranchen inkl. Crash & Gebühren prüfen',
        text: 'Szenarien, Kaufkraft (ca. 2 % Inflation) und Ordergebühren direkt im Chart vergleichen.',
        icon: TrendingUp,
      },
      {
        label: '3. Termine abhaken oder in Kalender speichern',
        text: 'Offene Handelstage als .ics exportieren und jede Order ruhig dokumentieren.',
        icon: Calendar,
      },
    ],
  },
  kosten: {
    title: 'Kosten-Röntgen-Anleitung',
    subtitle: 'In drei ruhigen Schritten zu mehr Klarheit über Alltag, Gebühren und Verträge:',
    steps: [
      {
        label: '1. Alltagsausgaben in Lebenszeit umrechnen',
        text: 'Prüfe, wie viele Arbeitsstunden und Jahre bis zum Ziel laufende Ausgaben wirklich kosten.',
        icon: Clock,
      },
      {
        label: '2. Produkt- & Fondskosten vergleichen',
        text: 'Vergleiche ETFs direkt gegen Bank-Fonds, Rentenpolicen oder Vermögensverwaltung inkl. Kaufkraft.',
        icon: Scale,
      },
      {
        label: '3. Verträge prüfen & Sparrate erhöhen',
        text: 'Liste echte Abos lokal auf, speichere Kündigungs-Erinnerungen und teste die Ersparnis als Extra-Sparrate.',
        icon: ReceiptText,
      },
    ],
  },
  lebensplan: {
    title: 'Lebensplan-Anleitung',
    subtitle: 'Plane Wendepunkte, Sparziele und Auszeiten nüchtern auf einer gemeinsamen Zeitachse:',
    steps: [
      {
        label: '1. Lebensereignisse & Fazit',
        text: 'Plane Gehaltssprung, Elternzeit, Sabbatical oder größere Anschaffungen und sieh sofort Alter, Tiefpunkt, Überholpunkt und Fazit.',
        icon: Calendar,
      },
      {
        label: '2. Sparziele & Auszeit planen',
        text: 'Trenn kurzfristige Wünsche in eigene Töpfe und rechne Sabbatical oder 4-Tage-Woche ehrlich gegen dein Budget.',
        icon: SlidersHorizontal,
      },
      {
        label: '3. Immobilie separat prüfen',
        text: 'Für Kauf vs. Miete inkl. Bundesländern, Steuermix und Einliegerwohnung findest du alles im eigenen Tab „Immobilie“.',
        icon: Home,
      },
    ],
  },
  immobilie: {
    title: 'Immobilien-Anleitung',
    subtitle: 'Vergleiche Kauf vs. Mieten + Investieren ehrlich und ohne Banken-Schönrechnerei:',
    steps: [
      {
        label: '1. Kauf- & Finanzierungsdaten setzen',
        text: 'Bundesland, Eigenkapital (bar oder aus Depot), Zinsbindung und Instandhaltung ehrlich abbilden.',
        icon: Home,
      },
      {
        label: '2. Fair gegen Mieten + Investieren prüfen',
        text: 'Vergleiche Break-even-Kaltmiete, Leistbarkeit, versunkene Kosten und optional eine Einliegerwohnung.',
        icon: Scale,
      },
      {
        label: '3. Stabilität testen & verknüpfen',
        text: 'Prüfe die 9 Szenarien in der Matrix und übernimm das Szenario bei Bedarf in deinen Lebensplan.',
        icon: SlidersHorizontal,
      },
    ],
  },
  projektion: {
    title: 'Projektions-Anleitung',
    subtitle: 'Verstehe dein Wachstum vor Steuern und ohne Lebensereignisse auf einer ehrlichen Basis:',
    steps: [
      {
        label: '1. Szenarien & Kaufkraft einstellen',
        text: 'Teste Horizont, Rendite, Spar-Dynamik und variable Inflation direkt an deinem echten Fundament-Profil (Basis-Plan vor Steuern).',
        icon: TrendingUp,
      },
      {
        label: '2. Rebalancing & Notgroschen-Deckel prüfen',
        text: 'Vergleiche feste Allokation gegen frei wachsende Assets und prüfe, wie stark ein gedeckelter Notgroschen dein Ziel beschleunigt.',
        icon: Scale,
      },
      {
        label: '3. Lücke schließen & Meilensteine ablesen',
        text: 'Nutze die Ziel-Rückwärtsrechnung, prüfe die Schwankungsbreite (Monte Carlo) sowie Coast FIRE – Details zu Steuern, Crashs & Entnahme liegen in den eigenen Tabs.',
        icon: Compass,
      },
    ],
  },
  stresstest: {
    title: 'Stresstest-Anleitung',
    subtitle: 'Teste starke Marktphasen und lege deine persönlichen Spielregeln bei klarem Kopf fest:',
    steps: [
      {
        label: '1. Crash-Tiefe & Verlauf testen',
        text: 'Simuliere V-, U- und L-Verläufe oder lade echte Krisen von 2000 bis 2026 direkt auf dein Fundament-Depot.',
        icon: Activity,
      },
      {
        label: '2. Verhalten & Notgroschen prüfen',
        text: 'Vergleiche Panik-Verkauf, Halten, Sparplan und Reserve-Nachkauf – inklusive Kombi-Test „Crash + Jobverlust“.',
        icon: ShieldCheck,
      },
      {
        label: '3. Persönlichen Notfallzettel festlegen',
        text: 'Halte deine klaren Spielregeln schon an ruhigen Tagen schriftlich und druckbar fest.',
        icon: FileText,
      },
    ],
  },
  stellschrauben: {
    title: 'Stellschrauben-Anleitung',
    subtitle: 'In drei ruhigen Schritten zu den stärksten Hebeln und deiner stimmigen Depot-Mischung:',
    steps: [
      {
        label: '1. Stärkste Hebel vergleichen',
        text: 'Prüfe im Hebel-Ranking, ob dir gerade mehr Sparrate, mehr Zeit, höhere Rendite/niedrigere Kosten oder Dynamik den größten Sprung bringt.',
        icon: SlidersHorizontal,
      },
      {
        label: '2. Risiko & Rendite ausbalancieren',
        text: 'Teste eigene Depot-Mischungen samt Effizienzkurve, Crash-Anteil je Asset und persönlichem Schmerz-Limit.',
        icon: Scale,
      },
      {
        label: '3. Ruhig & steuerschonend umsetzen',
        text: 'Nutze den Sparplan-Umschichtungsrechner statt voreiliger Verkäufe und übernimm fertige Entscheidungen mit einem Klick in Fundament.',
        icon: ShieldCheck,
      },
    ],
  },
  entnahme: {
    title: 'Entnahme- & Renten-Anleitung',
    subtitle: 'In drei ruhigen Schritten vom Vermögensaufbau in eine tragfähige Entnahmephase:',
    steps: [
      {
        label: '1. Freiheits-Stufen ehrlich berechnen',
        text: 'Vergleiche Coast, Barista und Full FIRE – auf Wunsch mit Inflation, Krankenversicherung im Frühruhestand und Anrechnung deiner Rente.',
        icon: Compass,
      },
      {
        label: '2. Zwei-Phasen-Lücke planen',
        text: 'Sieh den Unterschied zwischen der Brücken-Phase vor 67 (100 % Depot) und der Renten-Phase – sowie Kapitalerhalt gegen Kapitalverzehr.',
        icon: Scale,
      },
      {
        label: '3. Puffer & Entnahme stressfest machen',
        text: 'Teste 3-Töpfe-Strategie, Auffüll-Regel, Crash-Zeitpunkt und Entnahme-Strategien direkt im Labor.',
        icon: ShieldCheck,
      },
    ],
  },
  steuern: {
    title: 'Steuer- & FIFO-Anleitung',
    subtitle: 'In drei ruhigen Schritten zu einer sauberen Steuer- & Depot-Struktur:',
    steps: [
      {
        label: '1. Verkaufs-Reihenfolge steuern',
        text: 'Verstehe FIFO an einem Tranchen-Beispiel und prüfe, wie ETF-Splitting oder ein Teildepotübertrag Steuerzahlungen zeitlich nach hinten schieben.',
        icon: Layers,
      },
      {
        label: '2. Vorabpauschale im Januar absichern',
        text: 'Rechne mit dem BMF-Basiszins 2026 (3,20 %), Gewinn-Deckel, Ausschüttungen und Kirchensteuer genau aus, was dein Verrechnungskonto bereithalten sollte.',
        icon: Wallet,
      },
      {
        label: '3. Freibeträge & Sonderregeln nutzen',
        text: 'Verteile deinen Sparer-Pauschbetrag sauber, trenne die drei Verlusttöpfe (Stichtag 15. Dez.) und prüfe Günstigerprüfung sowie Krypto-Haltefristen.',
        icon: Scale,
      },
    ],
  },
  vermaechtnis: {
    title: 'Vermächtnis-Anleitung',
    subtitle: 'In drei ruhigen Schritten von der Generationen-Wirkung zur sauberen Vorsorge:',
    steps: [
      {
        label: '1. 3-Generationen-Wirkung prüfen',
        text: 'Sieh live mit deinen Fundament-Werten, was Kapital über 30, 60 und 90 Jahre bewegt – real nach Inflation, mit optionaler Entnahme und Erb-Übergangs-Check.',
        icon: TrendingUp,
      },
      {
        label: '2. Notfall-Ordner absichern & drucken',
        text: 'Dokumentiere Orte und Kontakte für 10 Lebensbereiche (ohne Passwörter/Seeds!) und erstelle ein ruhiges A4-Deckblatt für den Ernstfall.',
        icon: FileText,
      },
      {
        label: '3. Erben, Schenken & Erbfolge verstehen',
        text: 'Rechne § 16 / § 19 ErbStG, den richtigen 10-Jahres-Rhythmus und die gesetzliche Erbfolge ohne Testament durch.',
        icon: Scale,
      },
    ],
  },
  regeln: {
    title: 'Regeln- & Audit-Anleitung',
    subtitle: 'In drei ruhigen Schritten zu deiner verbindlichen Anlagestrategie und laufenden Pflege:',
    steps: [
      {
        label: '1. Yagibasan-Score & IPS prüfen',
        text: 'Prüfe im 6-Säulen-Überblick, wo dein Plan bereits steht, und fasse alle Regeln aus Tabs 01–12 auf einer druckbaren A4-Seite zusammen.',
        icon: ShieldCheck,
      },
      {
        label: '2. Module & nächste Sparrate steuern',
        text: 'Hake die 16 Mentoring-Module ab und verteile deine nächste Monats-Sparrate steuerschonend nach der 5/25-Regel.',
        icon: Scale,
      },
      {
        label: '3. Ruhig pflegen & dokumentieren',
        text: 'Führe deinen Quartals-/Jahres-Check-in mit Historie, Kalendereintrag (.ics), Entscheidungs-Tagebuch und lokalem Backup.',
        icon: Calendar,
      },
    ],
  },
};

export interface FundamentGuideBannerProps {
  tabId?: DashboardTabId;
  onDismiss: () => void;
  /** Klappt die 3-Schritte-Anleitung auf schmalen Bildschirmen (< md) initial ein (z. B. freier Einstieg in Tab 11). */
  defaultCollapsedMobile?: boolean;
}

export const FundamentGuideBanner: React.FC<FundamentGuideBannerProps> = ({
  tabId = 'fundament',
  onDismiss,
  defaultCollapsedMobile = false,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(!defaultCollapsedMobile);
  const guide = TAB_GUIDES[tabId];
  if (!guide) return null;

  return (
    <div className="wb-no-print relative overflow-hidden rounded-2xl border border-[#e0937a]/25 bg-gradient-to-r from-[#171311] via-[#131211] to-[#141414] px-4 py-3.5 sm:px-5 sm:py-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/60 to-transparent"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
              {guide.title}
            </span>
            {defaultCollapsedMobile && (
              <button
                type="button"
                aria-expanded={isMobileOpen}
                onClick={() => setIsMobileOpen((v) => !v)}
                className="md:hidden text-[11px] font-medium text-[#e0937a] underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
              >
                {isMobileOpen ? 'Weniger anzeigen' : 'Anleitung öffnen'}
              </button>
            )}
            <p
              className={`${
                isMobileOpen ? 'block' : 'hidden md:block'
              } text-xs text-[#efe7dd]/75`}
            >
              {guide.subtitle}
            </p>
          </div>
          <div
            className={`${
              isMobileOpen ? 'grid' : 'hidden md:grid'
            } grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3`}
          >
            {guide.steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.label}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#0b0b0b]/70 px-3 py-2.5"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#efe7dd]">{step.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#efe7dd]/65">
                      {step.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Anleitung ausblenden"
          className="flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0d0d0d] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
