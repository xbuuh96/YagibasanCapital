import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";
import WealthRankTool from "./WealthRankTool";
import BruttoNettoRechnerModal from "./BruttoNettoRechnerModal";
import BudgetRechnerModal from "./BudgetRechnerModal";
import EtfZinseszinsModal from "./EtfZinseszinsModal";
import FreiheitsRechnerModal from "./FreiheitsRechnerModal";
import GenerationenRechnerModal from "./GenerationenRechnerModal";
import FinanzDashboard from "./FinanzDashboard";
import FinanzDashboardShowcase from "./FinanzDashboardShowcase";
import SiteFooter from "./SiteFooter";
import InstallAppPrompt, { openInstallAppGuide } from "./components/InstallAppPrompt";
import MentoringAuditModal from "./components/MentoringAuditModal";
import {
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BarChart,
  Calculator,
  Compass,
  PieChart,
  Wallet,
  Mail,
  ExternalLink,
  Heart,
  TrendingUp,
  LineChart,
  MessageCircle,
  Check,
  Minus,
  X,
  Clock,
  Target,
  ShieldCheck,
  Settings,
  UserCheck,
  TrendingDown,
  Send,
  Loader2,
  LayoutDashboard,
  Menu,
  FileSpreadsheet,
} from "lucide-react";

const LEGAL_FONT_STYLES = `
  @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 300; src: url('/fonts/montserrat-v31-latin-300.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 400; src: url('/fonts/montserrat-v31-latin-regular.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 500; src: url('/fonts/montserrat-v31-latin-500.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 600; src: url('/fonts/montserrat-v31-latin-600.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 700; src: url('/fonts/montserrat-v31-latin-700.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 400; src: url('/fonts/playfair-display-v40-latin-regular.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 600; src: url('/fonts/playfair-display-v40-latin-600.woff2') format('woff2'); }
  @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 700; src: url('/fonts/playfair-display-v40-latin-700.woff2') format('woff2'); }
  .font-serif-elegant { font-family: 'Playfair Display', serif; }
`;

interface LegalPageProps {
  onOpenCookieSettings: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onBackToFooter: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onLogoClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

function LegalHeader({
  onBackToFooter,
  onLogoClick,
}: Pick<LegalPageProps, "onBackToFooter" | "onLogoClick">) {
  return (
    <nav className="sticky top-0 z-[100] bg-[#100d0b]/[0.94] backdrop-blur-md pt-[env(safe-area-inset-top)] shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
      />
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 md:px-10 xl:px-12 py-2.5 sm:py-3 lg:py-0 lg:h-[72px]">
        <a
          href="#"
          onClick={onLogoClick}
          className="flex shrink-0 items-center gap-2 min-[385px]:gap-2.5 lg:gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 rounded-sm"
          aria-label="Yagibasan Capital Startseite"
        >
          <img
            src="/Icon_Verlauf_HighRes.png"
            alt="Yagibasan Capital Icon"
            className="h-8 w-8 lg:h-9 lg:w-9 object-contain shrink-0 drop-shadow-[0_0_16px_rgba(224,147,122,0.36)] group-hover:drop-shadow-[0_0_20px_rgba(224,147,122,0.48)] transition-all duration-300"
          />
          <span
            aria-hidden="true"
            className="hidden lg:block relative top-[6px] overflow-hidden shrink-0 h-[30px] aspect-[2.765/1]"
          >
            <img
              src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
              alt=""
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[114.3%] max-w-none h-auto pointer-events-none select-none"
            />
          </span>
          <span
            aria-hidden="true"
            className="hidden min-[345px]:block lg:hidden relative overflow-hidden shrink-0 h-[15px] min-[385px]:h-[17px] sm:h-[20px] aspect-[4.16/1]"
          >
            <img
              src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
              alt=""
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[44.3%] w-[114.3%] max-w-none h-auto pointer-events-none select-none"
            />
          </span>
        </a>
        <a
          href="#"
          onClick={onBackToFooter}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.08] text-[#f3c1ae] hover:border-[#e0937a] hover:bg-[#e0937a]/[0.16] hover:text-[#f4ede3] transition-all duration-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#e0937a]" />
          <span>Zurück zur Startseite</span>
        </a>
      </div>
    </nav>
  );
}

function Impressum({ onOpenCookieSettings, onBackToFooter, onLogoClick }: LegalPageProps) {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#0e0c0b] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#0e0c0b]">
      <style dangerouslySetInnerHTML={{ __html: LEGAL_FONT_STYLES }} />
      <LegalHeader onBackToFooter={onBackToFooter} onLogoClick={onLogoClick} />

      <section className="flex-1 w-full py-12 sm:py-16 px-5 sm:px-6 max-w-4xl mx-auto relative">
        <div className="absolute top-0 right-0 w-64 h-64 sm:w-96 sm:h-96 bg-[#e0937a] rounded-full blur-[200px] sm:blur-[250px] opacity-10 pointer-events-none"></div>
        <h1 className="inline-block font-serif-elegant font-normal text-3xl sm:text-4xl md:text-5xl bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent pb-2.5 -mb-2.5 leading-[1.22] mb-10 sm:mb-12 relative z-10">
          Impressum
        </h1>
        <div className="space-y-10 sm:space-y-12 text-gray-300 font-light leading-relaxed relative z-10 text-sm sm:text-base mt-8 sm:mt-10">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#efe7dd] mb-3 sm:mb-4 border-b border-[#e0937a]/20 pb-2">
              Angaben gemäß § 5 DDG
            </h2>
            <p>
              Burak Yagibasan<br />
              Untere Wiesenstraße 30<br />
              57271 Hilchenbach
            </p>
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#efe7dd] mb-3 sm:mb-4 border-b border-[#e0937a]/20 pb-2">
              Kontakt
            </h2>
            <p>
              Telefon: 0157 53 69 89 17<br />
              E-Mail: <a href="mailto:office@yagibasan-capital.de" className="text-[#e0937a] hover:underline transition-all break-all">office@yagibasan-capital.de</a>
            </p>
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#efe7dd] mb-3 sm:mb-4 border-b border-[#e0937a]/20 pb-2">
              Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
            </h2>
            <p>
              Burak Yagibasan<br />
              Untere Wiesenstraße 30<br />
              57271 Hilchenbach
            </p>
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#efe7dd] mb-3 sm:mb-4 border-b border-[#e0937a]/20 pb-2">
              Tätigkeitsbeschreibung
            </h2>
            <p>
              Mentoring und Wissensvermittlung im Bereich der allgemeinen Wirtschafts- und Finanzbildung, des finanziellen Mindsets sowie der Budget- und strategischen Lebensplanung.<br /><br />
              <span className="text-gray-400 text-xs sm:text-sm">
                (Ausdrücklich ausgeschlossen sind jegliche erlaubnispflichtige Tätigkeiten, insbesondere die Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG und der GewO §34 f/h.)
              </span>
            </p>
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#efe7dd] mb-3 sm:mb-4 border-b border-[#e0937a]/20 pb-2">
              Verbraucherstreitbeilegung / Universalschlichtungsstelle
            </h2>
            <p>
              Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen (§ 36 VSBG).
            </p>
          </div>
        </div>
      </section>

      <SiteFooter onOpenCookieSettings={onOpenCookieSettings} />
    </div>
  );
}

function Datenschutz({ onOpenCookieSettings, onBackToFooter, onLogoClick }: LegalPageProps) {
  const datenschutzHTML = `<h2>1. Datenschutz auf einen Blick</h2>
<h3>Allgemeine Hinweise</h3>
<p>Die folgenden Hinweise geben einen einfachen Überblick darüber, was mit Ihren personenbezogenen Daten passiert, wenn Sie diese Website besuchen. Personenbezogene Daten sind alle Daten, mit denen Sie persönlich identifiziert werden können. Ausführliche Informationen zum Thema Datenschutz entnehmen Sie unserer unter diesem Text aufgeführten Datenschutzerklärung.</p>

<h2>2. Allgemeine Hinweise und Pflichtinformationen</h2>
<h3>Datenschutz</h3>
<p>Die Betreiber dieser Seiten nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend den gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.</p>

<h3>Hinweis zur verantwortlichen Stelle</h3>
<p>Die verantwortliche Stelle für die Datenverarbeitung auf dieser Website ist:</p>
<p>
Burak Yagibasan<br />
Untere Wiesenstr. 30<br />
57271 Hilchenbach<br />
Telefon: 0157 53 69 89 17<br />
E-Mail: <a href="mailto:office@yagibasan-capital.de">office@yagibasan-capital.de</a>
</p>

<h3>Widerruf Ihrer Einwilligung zur Datenverarbeitung</h3>
<p>Viele Datenverarbeitungsvorgänge sind nur mit Ihrer ausdrücklichen Einwilligung möglich. Sie können eine bereits erteilte Einwilligung jederzeit widerrufen. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Datenverarbeitung bleibt vom Widerruf unberührt.</p>

<h3>Beschwerderecht bei der zuständigen Aufsichtsbehörde</h3>
<p>Im Falle von Verstößen gegen die DSGVO steht den Betroffenen ein Beschwerderecht bei einer Aufsichtsbehörde zu. Das Beschwerderecht besteht unbeschadet anderweitiger verwaltungsrechtlicher oder gerichtlicher Rechtsbehelfe.</p>

<h3>SSL- bzw. TLS-Verschlüsselung</h3>
<p>Diese Seite nutzt aus Sicherheitsgründen und zum Schutz der Übertragung vertraulicher Inhalte, wie zum Beispiel Bestellungen oder Anfragen, die Sie an uns als Seitenbetreiber senden, eine SSL- bzw. TLS-Verschlüsselung.</p>

<h2>3. Datenerfassung auf unserer Website</h2>
<h3>Hosting (Vercel)</h3>
<p>Wir hosten unsere Website bei Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA. Vercel ist ein Cloud-Plattform-Anbieter. Wenn Sie unsere Website besuchen, erfasst Vercel verschiedene Logfiles inklusive Ihrer IP-Adressen. Die Verwendung von Vercel erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Wir haben ein berechtigtes Interesse an einer möglichst zuverlässigen Darstellung unserer Website.</p>

<h3>Vercel Analytics</h3>
<p>Zur technischen Optimierung unserer Website nutzen wir den Webanalyse-Dienst Vercel Analytics (Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA). Vercel Analytics führt eine cookiefreie Reichweitenmessung durch und erhebt anonymisierte Nutzungsdaten, ohne personenbezogene Nutzerprofile zu erstellen. Die Verarbeitung erfolgt auf Grundlage unseres berechtigten Interesses an einer stabilen und nutzerfreundlichen Gestaltung unseres Webangebots gemäß Art. 6 Abs. 1 lit. f DSGVO.</p>

<h3>Cookies & Einwilligungsverwaltung</h3>
<p>Unsere Website verwendet Cookies sowie lokale Speicherfunktionen Ihres Browsers (insbesondere localStorage), um grundlegende Funktionen bereitzustellen und Ihre Datenschutzeinstellungen zu sichern. Eingaben im interaktiven Finanz-Dashboard sowie in den Finanz-Rechnern werden ausschließlich lokal in Ihrem Browser (localStorage) gespeichert und nicht an einen Server übertragen. Technisch notwendige Cookies und Speicherungen (wie die Speicherung Ihrer gewählten Cookie-Präferenzen) sind für den sicheren und fehlerfreien Betrieb der Website erforderlich und erfolgen auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Optionale Kategorien (funktionale Komfortfunktionen sowie Marketing- oder externe Inhalte) werden ausschließlich nach Ihrer ausdrücklichen Einwilligung gemäß Art. 6 Abs. 1 lit. a DSGVO aktiviert. Sie können Ihre Auswahl jederzeit über den Punkt „Cookie-Einstellungen“ im Footer unserer Website anpassen oder eine erteilte Einwilligung mit Wirkung für die Zukunft widerrufen.</p>

<h3>Automatische Kursaktualisierung (Depot-Tracker)</h3>
<p>Alle Bestände, Stückzahlen, Kaufkurse und Verlaufsdaten im Depot-Tracker bleiben ausschließlich lokal in Ihrem Browser (localStorage) gespeichert und werden nicht an einen eigenen Nutzer-Account übertragen. Zur automatischen Kurs- und Wechselkursabfrage werden ausschließlich die von Ihnen gewählten Wertpapier-Kennungen (ISINs/Börsenkürzel), Spot-Symbole (BTC, ETH, XAU, XAG) bzw. Währungscodes über den eigenen Server-Endpunkt <code>/api/quotes</code> angefragt. Als externe Kursquellen sind dabei angebunden: <strong>Sparcero</strong> (MiFID-II-Kurse für Aktien und ETFs), <strong>gold-api.com</strong> (Spot-Kurse für Bitcoin, Ethereum, Gold und Silber) sowie <strong>frankfurter.dev</strong> (Referenz-Wechselkurse). Die Abfrage erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO zur bereitgestellten Kursanzeige auf Ihren Abruf hin.</p>

<h2>4. Formulare und Newsletter</h2>
<h3>Mentoring-Audit (Formspree)</h3>
<p>Für die Abwicklung unseres Erstgespräch-Audits nutzen wir den Dienst Formspree (Formspree Inc., San Francisco, CA, USA). Wenn Sie das Formular ausfüllen, werden Ihre Eingaben über die Server von Formspree an unsere E-Mail-Adresse (gehostet bei IONOS) weitergeleitet. Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO (Anbahnung eines Vertrages).</p>

<h3>Budgetplaner (Brevo)</h3>
<p>Die Anfragen für unseren kostenlosen Budgetplaner verarbeiten wir über den Dienst Brevo (Sendinblue GmbH, Köpenicker Straße 126, 10179 Berlin, Deutschland). Wenn Sie Ihre E-Mail-Adresse zur Anforderung des Budgetplaners eintragen, wird diese auf den Servern von Brevo innerhalb der Europäischen Union gespeichert. Die Bestätigung erfolgt im Double-Opt-In-Verfahren, um sicherzustellen, dass Sie tatsächlich der Inhaber der angegebenen E-Mail-Adresse sind. Ihre Daten werden genutzt, um Ihnen den angeforderten Budgetplaner sowie dazugehörige Folge-E-Mails zuzusenden. Die Datenverarbeitung erfolgt auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie können diese Einwilligung jederzeit widerrufen, indem Sie sich über den Abmeldelink in jeder E-Mail abmelden.</p>

<h3>Newsletter (Brevo)</h3>
<p>Für den Versand und die Verwaltung unseres Newsletters nutzen wir den Dienst Brevo (Sendinblue GmbH, Köpenicker Straße 126, 10179 Berlin, Deutschland). Wenn Sie sich für unseren Newsletter eintragen, wird Ihre E-Mail-Adresse auf den Servern von Brevo innerhalb der Europäischen Union gespeichert. Die Anmeldung erfolgt im Double-Opt-In-Verfahren, um sicherzustellen, dass Sie tatsächlich der Inhaber der angegebenen E-Mail-Adresse sind. Die Datenverarbeitung erfolgt auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie können diese Einwilligung jederzeit widerrufen, indem Sie den Newsletter über den Abmeldelink in jeder E-Mail abbestellen.</p>

<h2>5. eCommerce und Zahlungsanbieter</h2>
<h3>Stripe</h3>
<p>Sofern im Rahmen kostenpflichtiger Angebote eine Zahlung über Stripe angeboten wird, verarbeitet die Stripe Payments Europe, Ltd., 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, Irland, Ihre Zahlungsdaten (z. B. Kreditkarteninformationen) eigenverantwortlich zur Zahlungsabwicklung. Die Übermittlung Ihrer Daten an Stripe erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung).</p>

<h2>6. Ihre Rechte als betroffene Person</h2>
<p>Sie haben im Rahmen der geltenden gesetzlichen Bestimmungen (Art. 15–21 DSGVO) jederzeit das Recht auf unentgeltliche <strong>Auskunft</strong> über Ihre gespeicherten personenbezogenen Daten, deren Herkunft und Empfänger sowie den Zweck der Datenverarbeitung. Zudem stehen Ihnen ein Recht auf <strong>Berichtigung</strong>, <strong>Löschung</strong> oder <strong>Einschränkung der Verarbeitung</strong>, ein Recht auf <strong>Datenübertragbarkeit</strong> sowie ein <strong>Widerspruchsrecht</strong> gegen die Verarbeitung Ihrer personenbezogenen Daten zu.</p>
<p>Hierzu sowie zu weiteren Fragen zum Thema Datenschutz können Sie sich jederzeit per E-Mail an <a href="mailto:office@yagibasan-capital.de">office@yagibasan-capital.de</a> wenden.</p>`;

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#0e0c0b] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#0e0c0b]">
      <style dangerouslySetInnerHTML={{ __html: LEGAL_FONT_STYLES }} />
      <LegalHeader onBackToFooter={onBackToFooter} onLogoClick={onLogoClick} />

      <section className="flex-1 w-full py-12 sm:py-16 px-5 sm:px-6 max-w-4xl mx-auto relative">
        <style dangerouslySetInnerHTML={{ __html: `
          .datenschutz-content h2 { font-size: 1.2rem; color: #efe7dd; margin-top: 2.5rem; margin-bottom: 1rem; border-bottom: 1px solid rgba(224,147,122,0.2); padding-bottom: 0.5rem; font-weight: 600; }
          @media (min-width: 768px) { .datenschutz-content h2 { font-size: 1.375rem; margin-top: 2.75rem; margin-bottom: 1.25rem; } }
          .datenschutz-content h3 { font-size: 1.05rem; color: #e0937a; margin-top: 1.5rem; margin-bottom: 0.75rem; font-weight: 500; }
          @media (min-width: 768px) { .datenschutz-content h3 { font-size: 1.15rem; margin-top: 1.75rem; } }
          .datenschutz-content p { color: #d1d5db; font-weight: 300; line-height: 1.7; margin-bottom: 1.15rem; font-size: 0.875rem; }
          @media (min-width: 768px) { .datenschutz-content p { line-height: 1.78; margin-bottom: 1.35rem; font-size: 0.975rem; } }
          .datenschutz-content a { color: #e0937a; text-decoration: none; transition: all 0.3s ease; word-break: break-all; }
          .datenschutz-content a:hover { text-decoration: underline; color: #efe7dd; }
          .datenschutz-content ul { list-style-type: disc; padding-left: 1.25rem; color: #d1d5db; font-weight: 300; margin-bottom: 1.25rem; line-height: 1.65; font-size: 0.875rem; }
          @media (min-width: 768px) { .datenschutz-content ul { padding-left: 1.5rem; margin-bottom: 1.5rem; line-height: 1.78; font-size: 0.975rem; } }
          .datenschutz-content li { margin-bottom: 0.5rem; }
          .datenschutz-content strong { color: #efe7dd; font-weight: 500; }
        ` }} />
        <div className="absolute top-0 right-0 w-64 h-64 sm:w-96 sm:h-96 bg-[#e0937a] rounded-full blur-[200px] sm:blur-[250px] opacity-10 pointer-events-none"></div>
        <h1 className="inline-block font-serif-elegant font-normal text-3xl sm:text-4xl md:text-5xl bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent pb-2.5 -mb-2.5 leading-[1.22] mb-6 sm:mb-8 relative z-10">
          Datenschutzerklärung
        </h1>
        <div className="datenschutz-content relative z-10" dangerouslySetInnerHTML={{ __html: datenschutzHTML }} />
      </section>

      <SiteFooter onOpenCookieSettings={onOpenCookieSettings} />
    </div>
  );
}

interface MobilePillCarouselProps {
  pills: Array<{ num: string; label: string }>;
  ariaLabel: string;
  children: React.ReactNode[];
}

function MobilePillCarousel({ pills, ariaLabel, children }: MobilePillCarouselProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const getSnapPositions = (track: HTMLDivElement) => {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const cards = Array.from(track.children) as HTMLElement[];
    return cards.map((card, idx) =>
      idx === cards.length - 1 ? maxScroll : Math.min(maxScroll, card.offsetLeft)
    );
  };

  const handlePillClick = (idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const snaps = getSnapPositions(track);
    setActiveIdx(idx);
    track.scrollTo({ left: snaps[idx] ?? 0, behavior: "smooth" });
  };

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const track = trackRef.current;
      if (!track) return;
      const snaps = getSnapPositions(track);
      let best = 0;
      let minDist = Infinity;
      for (let i = 0; i < snaps.length; i++) {
        const dist = Math.abs(track.scrollLeft - snaps[i]);
        if (dist < minDist) {
          minDist = dist;
          best = i;
        }
      }
      setActiveIdx((prev) => (prev === best ? prev : best));
    });
  };

  return (
    <div className="w-full">
      <div className="grid grid-cols-4 gap-1.5 mb-3.5" role="group" aria-label={ariaLabel}>
        {pills.map((pill, idx) => {
          const isActive = activeIdx === idx;
          return (
            <button
              key={pill.num}
              type="button"
              aria-pressed={isActive}
              onClick={() => handlePillClick(idx)}
              className={`min-h-[44px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center text-center border transition-all duration-200 cursor-pointer ${
                isActive
                  ? "border-[#e0937a]/70 bg-gradient-to-b from-[#e0937a]/20 to-[#e0937a]/10 text-[#efe7dd] shadow-[0_4px_16px_-4px_rgba(224,147,122,0.3)]"
                  : "border-white/[0.08] bg-[#141312]/90 text-[#b8b0a6] hover:border-white/20 hover:text-[#efe7dd]"
              }`}
            >
              <span
                className={`text-[10px] font-bold tracking-[0.14em] tabular-nums leading-tight ${
                  isActive ? "text-[#e9a892]" : "text-[#8f877d]"
                }`}
              >
                {pill.num}
              </span>
              <span className="text-[11px] min-[390px]:text-[11.5px] font-semibold leading-tight mt-0.5 whitespace-nowrap">
                {pill.label}
              </span>
            </button>
          );
        })}
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        aria-label={`${ariaLabel} Karten`}
        className="relative flex gap-3 overflow-x-auto snap-x snap-mandatory yc-no-scrollbar pb-1 items-stretch"
        style={{ touchAction: "pan-x pan-y", overscrollBehaviorX: "contain" }}
      >
        {children.map((child, idx) => (
          <div
            key={idx}
            className={`w-[86%] shrink-0 flex flex-col ${
              idx === children.length - 1 ? "snap-end" : "snap-start"
            }`}
          >
            {child}
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {pills.map((pill, idx) => (
            <span
              key={pill.num}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                activeIdx === idx ? "w-5 bg-[#e0937a]" : "w-1.5 bg-white/20"
              }`}
            />
          ))}
        </div>
        <span className="text-[11px] text-[#b8b0a6] tabular-nums font-medium">
          {activeIdx + 1} / {pills.length}
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileHeroCalm, setIsMobileHeroCalm] = useState(() =>
    typeof window !== "undefined" ? window.scrollY < 420 : true
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [currentPath, setCurrentPath] = useState(window.location.hash);
  const [openFaq, setOpenFaq] = useState<any>(null);
  const [hoveredAsset, setHoveredAsset] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState({ Tage: 0, Std: 0, Min: 0, Sek: 0 });
  const [calcYears, setCalcYears] = useState(10);
  const [startkapital, setStartkapital] = useState(10000);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previousCalculator, setPreviousCalculator] = useState<
    "bruttoNetto" | "budget" | "etf" | "freiheit" | "wealthRank" | "generationen" | null
  >(null);
  const [isBruttoNettoOpen, setIsBruttoNettoOpen] = useState(false);
  const [isWealthRankOpen, setIsWealthRankOpen] = useState(false);
  const [wealthPrefilledWealth, setWealthPrefilledWealth] = useState<number | null>(null);
  const [wealthPrefilledAge, setWealthPrefilledAge] = useState<number | null>(null);
  const [wealthPrefilledSavings, setWealthPrefilledSavings] = useState<number | null>(null);
  const [wealthPrefillVersion, setWealthPrefillVersion] = useState(0);
  const [isBudgetRechnerOpen, setIsBudgetRechnerOpen] = useState(false);
  const [budgetPrefilledNetIncome, setBudgetPrefilledNetIncome] = useState<number | null>(null);
  const [budgetPrefillVersion, setBudgetPrefillVersion] = useState(0);
  const [isEtfRechnerOpen, setIsEtfRechnerOpen] = useState(false);
  const [etfPrefilledSavings, setEtfPrefilledSavings] = useState<number | null>(null);
  const [etfPrefillVersion, setEtfPrefillVersion] = useState(0);
  const [etfPrefillSourceLabel, setEtfPrefillSourceLabel] = useState<string | null>(null);
  const [isFreiheitsRechnerOpen, setIsFreiheitsRechnerOpen] = useState(false);
  const [freiheitPrefilledStartCapital, setFreiheitPrefilledStartCapital] = useState<number | null>(null);
  const [freiheitPrefilledMonthlySavings, setFreiheitPrefilledMonthlySavings] = useState<number | null>(null);
  const [freiheitPrefillVersion, setFreiheitPrefillVersion] = useState(0);
  const [isGenerationenRechnerOpen, setIsGenerationenRechnerOpen] = useState(false);
  const [genPrefilledStartCapital, setGenPrefilledStartCapital] = useState<number | null>(null);
  const [genPrefilledMonthlySavings, setGenPrefilledMonthlySavings] = useState<number | null>(null);
  const [genPrefillVersion, setGenPrefillVersion] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const [budgetConsent, setBudgetConsent] = useState(false);
  const [isBudgetSubmitting, setIsBudgetSubmitting] = useState(false);
  const [isBudgetSuccess, setIsBudgetSuccess] = useState(false);
  
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [isNewsletterSubmitting, setIsNewsletterSubmitting] = useState(false);
  const [isNewsletterSuccess, setIsNewsletterSuccess] = useState(false);
  const [auditConsent, setAuditConsent] = useState(false);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDesktopLeistungenOpen, setIsDesktopLeistungenOpen] = useState(false);
  const [isDesktopRechnerOpen, setIsDesktopRechnerOpen] = useState(false);
  const [isMobileRechnerOpen, setIsMobileRechnerOpen] = useState(false);
  const [isMobileLeistungenOpen, setIsMobileLeistungenOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const menuRef = useRef<HTMLDivElement>(null);
  const desktopLeistungenRef = useRef<HTMLDivElement>(null);
  const desktopRechnerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const heroDashboardBtnRef = useRef<HTMLButtonElement>(null);
  const LEGAL_RETURN_SCROLL_KEY = "yc_legal_return_scroll_y";
  const savedScrollYRef = useRef<number | null>(null);
  const prevPathRef = useRef<string>(window.location.hash);
  const pendingRestoreScrollRef = useRef<number | null>(null);
  const pendingAnchorRef = useRef<string | null>(null);
  const returnToDashboardRef = useRef<boolean>(false);
  const returnToFooterRef = useRef<boolean>(false);
  const returnStabilizeTokenRef = useRef<number>(0);
  const isModalOpenRef = useRef<boolean>(false);
  isModalOpenRef.current = isModalOpen;

  const ALIAS_ANCHOR_IDS: Record<string, string> = {
    "ueber-mich": "about",
    "unterschied": "vergleich",
    "leistungen": "mentoring",
    "preise": "pakete",
  };
  const resolveAnchorId = (href: string) => {
    const raw = href.replace(/^#/, "");
    return ALIAS_ANCHOR_IDS[raw] || raw;
  };

  const saveScrollBeforeLegal = () => {
    const y = Math.max(0, Math.round(window.scrollY));
    savedScrollYRef.current = y;
    try {
      window.sessionStorage.setItem(LEGAL_RETURN_SCROLL_KEY, String(y));
    } catch {
      // sessionStorage optional
    }
  };

  const instantScrollTo = (top: number) => {
    const target = Math.max(0, Math.round(top));
    const htmlEl = document.documentElement;
    const prevBehavior = htmlEl.style.scrollBehavior;
    htmlEl.style.scrollBehavior = "auto";
    try {
      window.scrollTo({ top: target, left: 0, behavior: "instant" as ScrollBehavior });
    } catch {
      window.scrollTo(0, target);
    }
    window.requestAnimationFrame(() => {
      htmlEl.style.scrollBehavior = prevBehavior;
    });
  };

  const isDashboardHash = (hash: string) => hash === "#dashboard" || hash === "#workbook";

  const closeAllNavDropdowns = () => {
    setIsMenuOpen(false);
    setIsDesktopLeistungenOpen(false);
    setIsDesktopRechnerOpen(false);
    setIsMobileRechnerOpen(false);
    setIsMobileLeistungenOpen(false);
  };

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    closeAllNavDropdowns();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#");
    }
  };

  const getAnchorScrollTop = (targetId: string): number | null => {
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return null;
    const isDesktop = window.innerWidth >= 1024;
    const offset = isDesktop ? (targetId === "pakete" ? 76 : 80) : 60;
    return Math.max(
      0,
      Math.round(targetEl.getBoundingClientRect().top + window.scrollY - offset)
    );
  };

  const measureMobileHeroCalm = (): boolean => {
    const btn = heroDashboardBtnRef.current;
    if (!btn) return window.scrollY < 420;
    const navH = navRef.current ? navRef.current.getBoundingClientRect().height : 56;
    return btn.getBoundingClientRect().bottom > navH;
  };

  const stabilizeAnchorScroll = (targetId: string) => {
    const token = ++returnStabilizeTokenRef.current;
    let cancelled = false;
    const cleanupFns: Array<() => void> = [];

    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      for (const fn of cleanupFns) fn();
    };

    const align = () => {
      if (cancelled || token !== returnStabilizeTokenRef.current) return;
      const top = getAnchorScrollTop(targetId);
      if (top === null) return;
      instantScrollTo(top);
      setIsScrolled(top > 60);
      setIsMobileHeroCalm(measureMobileHeroCalm());
    };

    const onUserScroll = () => stop();
    window.addEventListener("wheel", onUserScroll, { passive: true, once: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true, once: true });
    window.addEventListener("keydown", onUserScroll, { passive: true, once: true });
    cleanupFns.push(() => {
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
      window.removeEventListener("keydown", onUserScroll);
    });

    const raf1 = window.requestAnimationFrame(() => {
      align();
      const raf2 = window.requestAnimationFrame(align);
      cleanupFns.push(() => window.cancelAnimationFrame(raf2));
    });
    cleanupFns.push(() => window.cancelAnimationFrame(raf1));

    if (document.fonts && typeof document.fonts.ready?.then === "function") {
      document.fonts.ready.then(() => {
        if (!cancelled && token === returnStabilizeTokenRef.current) align();
      });
    }

    const pendingImgs = Array.from(document.querySelectorAll("img")).filter((im) => !im.complete);
    for (const img of pendingImgs) {
      const onImgDone = () => {
        if (!cancelled && token === returnStabilizeTokenRef.current) align();
      };
      img.addEventListener("load", onImgDone, { once: true });
      img.addEventListener("error", onImgDone, { once: true });
      cleanupFns.push(() => {
        img.removeEventListener("load", onImgDone);
        img.removeEventListener("error", onImgDone);
      });
    }

    const timer = window.setTimeout(stop, 450);
    cleanupFns.push(() => window.clearTimeout(timer));
  };

  const getFooterScrollTop = (): number => {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const footerEl = document.querySelector("footer");
    if (!footerEl) return maxScroll;
    const rect = footerEl.getBoundingClientRect();
    const footerTop = Math.round(rect.top + window.scrollY);
    if (rect.height <= window.innerHeight) {
      return maxScroll;
    }
    const navH = window.innerWidth >= 1024 ? 72 : 56;
    return Math.max(0, Math.min(maxScroll, footerTop - navH));
  };

  const stabilizeFooterScroll = () => {
    const token = ++returnStabilizeTokenRef.current;
    let cancelled = false;
    const cleanupFns: Array<() => void> = [];

    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      for (const fn of cleanupFns) fn();
    };

    const align = () => {
      if (cancelled || token !== returnStabilizeTokenRef.current) return;
      const top = getFooterScrollTop();
      instantScrollTo(top);
      setIsScrolled(top > 60);
      setIsMobileHeroCalm(measureMobileHeroCalm());
    };

    const onUserScroll = () => stop();
    window.addEventListener("wheel", onUserScroll, { passive: true, once: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true, once: true });
    window.addEventListener("keydown", onUserScroll, { passive: true, once: true });
    cleanupFns.push(() => {
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
      window.removeEventListener("keydown", onUserScroll);
    });

    const raf1 = window.requestAnimationFrame(() => {
      align();
      const raf2 = window.requestAnimationFrame(align);
      cleanupFns.push(() => window.cancelAnimationFrame(raf2));
    });
    cleanupFns.push(() => window.cancelAnimationFrame(raf1));

    if (document.fonts && typeof document.fonts.ready?.then === "function") {
      document.fonts.ready.then(() => {
        if (!cancelled && token === returnStabilizeTokenRef.current) align();
      });
    }

    const pendingImgs = Array.from(document.querySelectorAll("img")).filter((im) => !im.complete);
    for (const img of pendingImgs) {
      const onImgDone = () => {
        if (!cancelled && token === returnStabilizeTokenRef.current) align();
      };
      img.addEventListener("load", onImgDone, { once: true });
      img.addEventListener("error", onImgDone, { once: true });
      cleanupFns.push(() => {
        img.removeEventListener("load", onImgDone);
        img.removeEventListener("error", onImgDone);
      });
    }

    const timer = window.setTimeout(stop, 600);
    cleanupFns.push(() => window.clearTimeout(timer));
  };

  const handleReturnFromLegalToFooter = (e?: React.MouseEvent<HTMLAnchorElement>) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnToFooterRef.current = true;
    returnToDashboardRef.current = false;
    pendingAnchorRef.current = null;
    pendingRestoreScrollRef.current = null;
    savedScrollYRef.current = null;
    try {
      window.sessionStorage.removeItem(LEGAL_RETURN_SCROLL_KEY);
    } catch {
      // sessionStorage optional
    }
    if (window.history && window.history.pushState) {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    }
    prevPathRef.current = "";
    setCurrentPath("");
  };

  const handleReturnFromLegalToHero = (e?: React.MouseEvent<HTMLAnchorElement>) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnStabilizeTokenRef.current += 1;
    returnToFooterRef.current = false;
    returnToDashboardRef.current = false;
    pendingAnchorRef.current = null;
    pendingRestoreScrollRef.current = 0;
    savedScrollYRef.current = null;
    try {
      window.sessionStorage.removeItem(LEGAL_RETURN_SCROLL_KEY);
    } catch {
      // sessionStorage optional
    }
    if (window.history && window.history.pushState) {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    }
    prevPathRef.current = "";
    setCurrentPath("");
    setIsScrolled(false);
    setIsMobileHeroCalm(true);
    instantScrollTo(0);
  };

  const handleReturnFromDashboardToSection = () => {
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnToFooterRef.current = false;
    returnToDashboardRef.current = true;
    pendingAnchorRef.current = null;
    pendingRestoreScrollRef.current = null;
    if (window.history && window.history.pushState) {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    }
    prevPathRef.current = "";
    setCurrentPath("");
  };

  const handleReturnFromDashboardToHero = () => {
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnStabilizeTokenRef.current += 1;
    returnToDashboardRef.current = false;
    pendingAnchorRef.current = null;
    pendingRestoreScrollRef.current = 0;
    if (window.history && window.history.pushState) {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    }
    prevPathRef.current = "";
    setCurrentPath("");
    setIsScrolled(false);
    setIsMobileHeroCalm(true);
    instantScrollTo(0);
  };

  const handleOpenDashboard = () => {
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnStabilizeTokenRef.current += 1;
    returnToDashboardRef.current = false;
    window.location.hash = "#dashboard";
  };

  const desktopLeistungenItems = [
    { label: "16 Module", desc: "Struktur & Praxis in 4 Wochen", href: "#mentoring" },
    { label: "Passt das zu dir?", desc: "Ehrliche Einordnung vorab", href: "#eignung" },
    { label: "Der Ablauf", desc: "Von Fragebogen bis Übergabe", href: "#ablauf" },
    { label: "Budgetplaner", desc: "Kostenlose Excel-Vorlage", href: "#budgetplaner" },
    { label: "Newsletter", desc: "Ruhige Impulse per Mail", href: "#newsletter" },
  ];

  const COOKIE_CONSENT_KEY = "yc_cookie_consent_v1";
  const [showCookieBanner, setShowCookieBanner] = useState(false);
  const [showCookieSettings, setShowCookieSettings] = useState(false);
  const [cookiePreferences, setCookiePreferences] = useState({
    necessary: true,
    functional: false,
    marketing: false,
  });

  useEffect(() => {
    if (
      currentPath === "#impressum" ||
      currentPath === "#datenschutz" ||
      isDashboardHash(currentPath)
    ) {
      return;
    }
    let rafId: number | null = null;
    const evaluateScrollState = () => {
      rafId = null;
      setIsScrolled((prev) =>
        window.scrollY > 60 ? true : window.scrollY < 15 ? false : prev
      );
      const nextCalm = measureMobileHeroCalm();
      setIsMobileHeroCalm((prev) => (prev === nextCalm ? prev : nextCalm));
    };
    const scheduleScrollState = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(evaluateScrollState);
    };
    evaluateScrollState();
    window.addEventListener("scroll", scheduleScrollState, { passive: true });
    window.addEventListener("resize", scheduleScrollState, { passive: true });
    window.addEventListener("orientationchange", scheduleScrollState, { passive: true });
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleScrollState);
      window.removeEventListener("resize", scheduleScrollState);
      window.removeEventListener("orientationchange", scheduleScrollState);
    };
  }, [currentPath]);

  useEffect(() => {
    if (
      currentPath === "#impressum" ||
      currentPath === "#datenschutz" ||
      isDashboardHash(currentPath)
    ) {
      setScrollProgress(0);
      return;
    }
    const updateScrollProgress = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setScrollProgress(progress);
    };

    updateScrollProgress();
    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    window.addEventListener("resize", updateScrollProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrollProgress);
      window.removeEventListener("resize", updateScrollProgress);
    };
  }, [currentPath]);

  useEffect(() => {
    const scrollSpyZones: Array<{ id: string; navHref: string }> = [
      { id: "quote-buffett", navHref: "" },
      { id: "finanz-dashboard", navHref: "" },
      { id: "about", navHref: "#about" },
      { id: "mission", navHref: "#about" },
      { id: "werte-leiste", navHref: "#about" },
      { id: "vergleich", navHref: "#vergleich" },
      { id: "quote-naval", navHref: "" },
      { id: "depot", navHref: "" },
      { id: "rechner", navHref: "#rechner" },
      { id: "quote-zuckerberg", navHref: "#rechner" },
      { id: "rechner-hub", navHref: "#rechner-hub" },
      { id: "budgetplaner", navHref: "" },
      { id: "mentoring", navHref: "#mentoring" },
      { id: "eignung", navHref: "#eignung" },
      { id: "ablauf", navHref: "#ablauf" },
      { id: "pakete", navHref: "#pakete" },
      { id: "empfehlungen", navHref: "" },
      { id: "faq", navHref: "#faq" },
      { id: "abschluss-cta", navHref: "" },
      { id: "newsletter", navHref: "" },
      { id: "quote-marc-aurel", navHref: "" },
    ];

    if (
      currentPath === "#impressum" ||
      currentPath === "#datenschutz" ||
      isDashboardHash(currentPath)
    ) {
      return;
    }

    let rafId: number | null = null;

    const updateActiveSection = () => {
      rafId = null;

      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const triggerY = Math.max(120, Math.min(160, Math.round(navHeight + 56)));
      let currentActive = "";
      let matched = false;

      for (const zone of scrollSpyZones) {
        const el = document.getElementById(zone.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY && rect.bottom > triggerY) {
          currentActive = zone.navHref;
          matched = true;
          break;
        }
      }

      if (!matched) {
        for (const zone of scrollSpyZones) {
          const el = document.getElementById(zone.id);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= triggerY) {
            currentActive = zone.navHref;
          }
        }
      }

      setActiveSection((prev) => (prev === currentActive ? prev : currentActive));
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [currentPath]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      if (!isModalOpenRef.current) {
        document.body.style.overflow = prevOverflow;
      }
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) {
      setIsMobileRechnerOpen(false);
      setIsMobileLeistungenOpen(false);
    }
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isDesktopLeistungenOpen && !isDesktopRechnerOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isDesktopLeistungenOpen &&
        desktopLeistungenRef.current &&
        !desktopLeistungenRef.current.contains(target)
      ) {
        setIsDesktopLeistungenOpen(false);
      }
      if (
        isDesktopRechnerOpen &&
        desktopRechnerRef.current &&
        !desktopRechnerRef.current.contains(target)
      ) {
        setIsDesktopRechnerOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDesktopLeistungenOpen(false);
        setIsDesktopRechnerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDesktopLeistungenOpen, isDesktopRechnerOpen]);

  useEffect(() => {
    const onHashChange = () => {
      const nextHash = window.location.hash;
      const prevHash = prevPathRef.current;
      const wasLegal = prevHash === "#impressum" || prevHash === "#datenschutz";
      const wasDashboard = isDashboardHash(prevHash);
      const isNextLegal = nextHash === "#impressum" || nextHash === "#datenschutz";
      const isNextDashboard = isDashboardHash(nextHash);
      const isNextHome = nextHash === "" || nextHash === "#";

      // Scroll-Position vor dem Wechsel auf Impressum/Datenschutz sichern (nicht aus Dashboard)
      if (!wasLegal && !wasDashboard && isNextLegal) {
        if (savedScrollYRef.current === null) {
          saveScrollBeforeLegal();
        }
        instantScrollTo(0);
      } else if (wasDashboard && isNextLegal) {
        savedScrollYRef.current = 0;
        try {
          window.sessionStorage.setItem(LEGAL_RETURN_SCROLL_KEY, "0");
        } catch {
          // sessionStorage optional
        }
        instantScrollTo(0);
      } else if (isNextDashboard) {
        // Scroll-Reset auf top: 0 passiert synchron vor dem Paint in useLayoutEffect
      } else if (wasDashboard && isNextHome && returnToDashboardRef.current) {
        // Rücksprung zur #finanz-dashboard-Sektion passiert synchron vor dem Paint in useLayoutEffect
      } else if (wasLegal && isNextHome) {
        // Bei Rückkehr aus Impressum/Datenschutz gespeicherte Scroll-Position vormerken
        let restoreY: number | null = savedScrollYRef.current;
        if (restoreY === null) {
          try {
            const raw = window.sessionStorage.getItem(LEGAL_RETURN_SCROLL_KEY);
            if (raw !== null) {
              const parsed = Number(raw);
              if (Number.isFinite(parsed) && parsed >= 0) {
                restoreY = parsed;
              }
            }
          } catch {
            // sessionStorage optional
          }
        }
        savedScrollYRef.current = null;
        try {
          window.sessionStorage.removeItem(LEGAL_RETURN_SCROLL_KEY);
        } catch {
          // sessionStorage optional
        }
        pendingRestoreScrollRef.current = restoreY !== null ? restoreY : 0;
      } else if (isNextLegal || isNextHome) {
        instantScrollTo(0);
      } else if ((wasDashboard || wasLegal) && !isNextDashboard && !isNextLegal && nextHash.startsWith("#")) {
        pendingAnchorRef.current = nextHash;
      }

      prevPathRef.current = nextHash;
      setCurrentPath(nextHash);
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onHashChange);
    };
  }, []);

  // Dashboard-Ansicht immer sofort bei top: 0 öffnen & beim Zurück-Klick sofort zur #finanz-dashboard-Sektion springen
  useLayoutEffect(() => {
    if (isDashboardHash(currentPath)) {
      returnStabilizeTokenRef.current += 1;
      instantScrollTo(0);
      return;
    }
    if (currentPath === "#impressum" || currentPath === "#datenschutz") return;
    if (returnToFooterRef.current) {
      returnToFooterRef.current = false;
      const targetY = getFooterScrollTop();
      instantScrollTo(targetY);
      setIsScrolled(targetY > 60);
      setIsMobileHeroCalm(measureMobileHeroCalm());
      stabilizeFooterScroll();
      return;
    }
    if (returnToDashboardRef.current) {
      returnToDashboardRef.current = false;
      const targetY = getAnchorScrollTop("finanz-dashboard");
      if (targetY !== null) {
        instantScrollTo(targetY);
        setIsScrolled(targetY > 60);
        setIsMobileHeroCalm(measureMobileHeroCalm());
        stabilizeAnchorScroll("finanz-dashboard");
      }
      return;
    }
    if (pendingAnchorRef.current) {
      const anchor = pendingAnchorRef.current;
      pendingAnchorRef.current = null;
      const targetId = resolveAnchorId(anchor);
      const targetY = getAnchorScrollTop(targetId);
      if (targetY !== null) {
        instantScrollTo(targetY);
        setIsScrolled(targetY > 60);
        setIsMobileHeroCalm(measureMobileHeroCalm());
        setActiveSection(`#${targetId}`);
        stabilizeAnchorScroll(targetId);
      }
    }
  }, [currentPath]);

  // Gespeicherte Scroll-Position sofort nach dem Rendern der Hauptansicht wiederherstellen
  useEffect(() => {
    if (currentPath === "#impressum" || currentPath === "#datenschutz" || isDashboardHash(currentPath)) return;
    if (pendingRestoreScrollRef.current === null) return;
    const targetY = pendingRestoreScrollRef.current;
    pendingRestoreScrollRef.current = null;
    window.requestAnimationFrame(() => {
      instantScrollTo(targetY);
    });
  }, [currentPath]);

  useEffect(() => {
    if (
      currentPath === "#impressum" ||
      currentPath === "#datenschutz" ||
      isDashboardHash(currentPath)
    ) {
      return;
    }
    const targetDate = new Date("2030-06-12T00:00:00").getTime();
    const updateCountdown = () => {
      const now = new Date().getTime();
      const distance = targetDate - now;
      if (distance > 0) {
        setTimeLeft({
          Tage: Math.floor(distance / (1000 * 60 * 60 * 24)),
          Std: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          Min: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
          Sek: Math.floor((distance % (1000 * 60)) / 1000),
        });
      }
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [currentPath]);

  useEffect(() => {
    try {
      const savedConsent = window.localStorage.getItem(COOKIE_CONSENT_KEY);
      if (savedConsent) {
        const parsed = JSON.parse(savedConsent);
        setCookiePreferences({
          necessary: true,
          functional: Boolean(parsed?.functional),
          marketing: Boolean(parsed?.marketing),
        });
        setShowCookieBanner(false);
      } else {
        setShowCookieBanner(true);
      }
    } catch (error) {
      console.error("Fehler beim Laden der Cookie-Einstellungen", error);
      setShowCookieBanner(true);
    }
  }, []);

  const saveCookieConsent = (nextPreferences: { necessary: boolean; functional: boolean; marketing: boolean }) => {
    const normalized = {
      necessary: true,
      functional: Boolean(nextPreferences.functional),
      marketing: Boolean(nextPreferences.marketing),
      updatedAt: new Date().toISOString(),
    };
    setCookiePreferences({
      necessary: true,
      functional: normalized.functional,
      marketing: normalized.marketing,
    });
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(normalized));
    } catch (error) {
      console.error("Fehler beim Speichern der Cookie-Einstellungen", error);
    }
    setShowCookieBanner(false);
    setShowCookieSettings(false);
  };

  const handleAcceptNecessaryCookies = () => {
    saveCookieConsent({ necessary: true, functional: false, marketing: false });
  };

  const handleAcceptAllCookies = () => {
    saveCookieConsent({ necessary: true, functional: true, marketing: true });
  };

  const handleSaveCustomCookies = () => {
    saveCookieConsent(cookiePreferences);
  };

  const handleOpenCookieSettings = (e: any) => {
    e.preventDefault();
    setShowCookieSettings(true);
    setShowCookieBanner(true);
  };

  const scrollToAnchor = (href: string, opts?: { instant?: boolean }) => {
    const wasLocked = isMenuOpen || document.body.style.overflow === "hidden";
    closeAllNavDropdowns();
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";

    const targetId = resolveAnchorId(href);
    const canonicalHref = `#${targetId}`;
    setActiveSection(canonicalHref);

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", canonicalHref);
    }

    const performScroll = () => {
      const targetTop = getAnchorScrollTop(targetId);
      if (targetTop === null) return;
      const prefersReducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: targetTop,
        left: 0,
        behavior: opts?.instant || prefersReducedMotion ? "auto" : "smooth",
      });
    };

    if (wasLocked) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(performScroll);
      });
    } else {
      window.requestAnimationFrame(performScroll);
    }
  };

  const handleMenuAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    scrollToAnchor(href);
  };

  const toggleFaq = (index: number) => setOpenFaq(openFaq === index ? null : index);
  
  const handleOpenModal = (e: any) => {
    e.preventDefault();
    setPreviousCalculator(null);
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };
  const handleCloseModal = () => {
    if (previousCalculator) {
      handleReturnToPreviousCalculator();
      return;
    }
    setIsModalOpen(false);
    setPreviousCalculator(null);
    document.body.style.overflow = "auto";
    setTimeout(() => {
      setIsSuccess(false);
      setIsSubmitting(false);
    }, 500);
  };

  const handleCloseModalCompletely = () => {
    setIsModalOpen(false);
    setPreviousCalculator(null);
    document.body.style.overflow = "auto";
    setTimeout(() => {
      setIsSuccess(false);
      setIsSubmitting(false);
    }, 500);
  };

  const handleReturnToPreviousCalculator = () => {
    const target = previousCalculator;
    setIsModalOpen(false);
    setPreviousCalculator(null);
    setTimeout(() => {
      setIsSuccess(false);
      setIsSubmitting(false);
    }, 200);
    if (!target) {
      document.body.style.overflow = "auto";
      return;
    }
    if (target === "bruttoNetto") setIsBruttoNettoOpen(true);
    else if (target === "budget") setIsBudgetRechnerOpen(true);
    else if (target === "etf") setIsEtfRechnerOpen(true);
    else if (target === "freiheit") setIsFreiheitsRechnerOpen(true);
    else if (target === "wealthRank") setIsWealthRankOpen(true);
    else if (target === "generationen") setIsGenerationenRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleOpenWealthRank = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsWealthRankOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseWealthRank = () => {
    setIsWealthRankOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleWealthRankToAudit = () => {
    setIsWealthRankOpen(false);
    setPreviousCalculator("wealthRank");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleWealthRankToGenerationen = (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => {
    setIsWealthRankOpen(false);
    setGenPrefilledStartCapital(payload.startCapital);
    setGenPrefilledMonthlySavings(payload.monthlySavings);
    setGenPrefillVersion((prev) => prev + 1);
    setIsGenerationenRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleWealthRankToBudget = () => {
    setIsWealthRankOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleOpenGenerationenRechner = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsGenerationenRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseGenerationenRechner = () => {
    setIsGenerationenRechnerOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleGenerationenRechnerToAudit = () => {
    setIsGenerationenRechnerOpen(false);
    setPreviousCalculator("generationen");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleGenerationenRechnerToBudget = () => {
    setIsGenerationenRechnerOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleOpenBruttoNetto = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsBruttoNettoOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseBruttoNetto = () => {
    setIsBruttoNettoOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleBruttoNettoToAudit = () => {
    setIsBruttoNettoOpen(false);
    setPreviousCalculator("bruttoNetto");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleBruttoNettoToBudgetPlaner = () => {
    setIsBruttoNettoOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleBruttoNettoToBudgetRechner = (monthlyNetAmount: number) => {
    setIsBruttoNettoOpen(false);
    setBudgetPrefilledNetIncome(monthlyNetAmount);
    setBudgetPrefillVersion((prev) => prev + 1);
    setIsBudgetRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleBruttoNettoToCompound = (monthlySavingsAmount: number) => {
    setIsBruttoNettoOpen(false);
    setEtfPrefilledSavings(monthlySavingsAmount);
    setEtfPrefillSourceLabel("Aus Brutto-Netto-Rechner übernommen");
    setEtfPrefillVersion((prev) => prev + 1);
    setIsEtfRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleOpenBudgetRechner = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsBudgetRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseBudgetRechner = () => {
    setIsBudgetRechnerOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleBudgetRechnerToAudit = () => {
    setIsBudgetRechnerOpen(false);
    setPreviousCalculator("budget");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleBudgetRechnerToBudget = () => {
    setIsBudgetRechnerOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleBudgetRechnerToCompound = (monthlySavingsAmount: number) => {
    setIsBudgetRechnerOpen(false);
    setEtfPrefilledSavings(monthlySavingsAmount);
    setEtfPrefillSourceLabel("Aus Budget-Rechner übernommen");
    setEtfPrefillVersion((prev) => prev + 1);
    setIsEtfRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleOpenEtfRechner = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsEtfRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseEtfRechner = () => {
    setIsEtfRechnerOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleEtfRechnerToAudit = () => {
    setIsEtfRechnerOpen(false);
    setPreviousCalculator("etf");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleEtfRechnerToBudget = () => {
    setIsEtfRechnerOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleEtfRechnerToFreiheit = (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => {
    setIsEtfRechnerOpen(false);
    setFreiheitPrefilledStartCapital(payload.startCapital);
    setFreiheitPrefilledMonthlySavings(payload.monthlySavings);
    setFreiheitPrefillVersion((prev) => prev + 1);
    setIsFreiheitsRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleOpenFreiheitsRechner = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    closeAllNavDropdowns();
    setIsFreiheitsRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleCloseFreiheitsRechner = () => {
    setIsFreiheitsRechnerOpen(false);
    document.body.style.overflow = "auto";
  };

  const handleFreiheitsRechnerToAudit = () => {
    setIsFreiheitsRechnerOpen(false);
    setPreviousCalculator("freiheit");
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleFreiheitsRechnerToBudget = () => {
    setIsFreiheitsRechnerOpen(false);
    scrollToAnchor("#budgetplaner");
  };

  const handleFreiheitsRechnerToWealthRank = (payload: {
    wealth: number;
    age: number;
    monthlySavings: number;
  }) => {
    setIsFreiheitsRechnerOpen(false);
    setWealthPrefilledWealth(payload.wealth);
    setWealthPrefilledAge(payload.age);
    setWealthPrefilledSavings(payload.monthlySavings);
    setWealthPrefillVersion((prev) => prev + 1);
    setIsWealthRankOpen(true);
    document.body.style.overflow = "hidden";
  };

  const handleFreiheitsRechnerToGenerationen = (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => {
    setIsFreiheitsRechnerOpen(false);
    setGenPrefilledStartCapital(payload.startCapital);
    setGenPrefilledMonthlySavings(payload.monthlySavings);
    setGenPrefillVersion((prev) => prev + 1);
    setIsGenerationenRechnerOpen(true);
    document.body.style.overflow = "hidden";
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (previousCalculator) {
        const target = previousCalculator;
        setIsModalOpen(false);
        setPreviousCalculator(null);
        setTimeout(() => {
          setIsSuccess(false);
          setIsSubmitting(false);
        }, 200);
        window.requestAnimationFrame(() => {
          if (target === "bruttoNetto") setIsBruttoNettoOpen(true);
          else if (target === "budget") setIsBudgetRechnerOpen(true);
          else if (target === "etf") setIsEtfRechnerOpen(true);
          else if (target === "freiheit") setIsFreiheitsRechnerOpen(true);
          else if (target === "wealthRank") setIsWealthRankOpen(true);
          else if (target === "generationen") setIsGenerationenRechnerOpen(true);
          document.body.style.overflow = "hidden";
        });
      } else {
        handleCloseModalCompletely();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [isModalOpen, previousCalculator]);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const form = e.target;
    const formData = new FormData(form);

    try {
      const response = await fetch("https://formspree.io/f/mojzkoky", {
        method: "POST",
        body: formData,
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (response.ok) {
        setIsSuccess(true);
        form.reset();
      } else {
        console.error("Fehler beim Formularversand");
      }
    } catch (error) {
      console.error("Netzwerkfehler", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBudgetSubmit = async (e: any) => {
    e.preventDefault();
    const rawFormData = new FormData(e.target);
    const budgetEmail = String(rawFormData.get("email") || "").trim();
    if (!budgetConsent || !budgetEmail) return;
    setIsBudgetSubmitting(true);

    const formData = new FormData();
    formData.append("EMAIL", budgetEmail);
    formData.append("email_address_check", "");
    formData.append("locale", "de");
    formData.append("html_type", "simple");

    try {
      await fetch(
        "https://d3a0dc41.sibforms.com/serve/MUIFAPnTiCh-201uOQLH-8vcenwI9L9caOaoJKC3DCP7uRTXO3Kdq40_RhiEXjxAQQ8yCNpbao01yFKvCArpFT3RGD1KYSIdu9-g8XtFby4WbcKWtsMhQBvGEpAGV0quCb5nImS12wFFmZn_D7rWVi2jLXoT6pjxgn0W4HIvMBuRV5MC8ymXYxDQRFkgQpW2tbKM8zM_98PboT7PjQ==",
        {
          method: "POST",
          mode: "no-cors",
          body: formData,
        }
      );
      setIsBudgetSuccess(true);
      e.target.reset();
    } catch (error) {
      console.error("Fehler beim Formular-Versand", error);
    } finally {
      setIsBudgetSubmitting(false);
    }
  };

  const handleNewsletterSubmit = async (e: any) => {
    e.preventDefault();
    if (!newsletterConsent || !newsletterEmail) return;
    setIsNewsletterSubmitting(true);

    const formData = new FormData();
    formData.append("EMAIL", newsletterEmail);
    formData.append("email_address_check", "");
    formData.append("locale", "de");
    formData.append("html_type", "simple");

    try {
      await fetch(
        "https://d3a0dc41.sibforms.com/serve/MUIFACDLW6jkSRk36aGvYZZ3I6LTZSpvCdqw9YRMZy2i_qod80tkve3KOYnN5EViGB1eRTBT9aQUYwXebZnZa0JLKTWmRYxevvRg6ae08ZQFySQ0iYzqNoFaf7lCd3m6laWUaqF9EeUAYtcl2gbiwulRPO5kIDCJryrCXL1AFfB75l_F6Yl1E-Glpm0_iYXBaYv-kyo2SZKSfeuzgA==",
        {
          method: "POST",
          mode: "no-cors",
          body: formData,
        }
      );
      setIsNewsletterSuccess(true);
      setNewsletterEmail("");
    } catch (error) {
      console.error("Fehler bei der Newsletter-Anmeldung", error);
    } finally {
      setIsNewsletterSubmitting(false);
    }
  };

  const depotWerte = { etfs: 55, aktien: 37, krypto: 8 };
  const colors = { etfs: "#efe7dd", aktien: "#e0937a", krypto: "#c5a059" };

  const getCenterText = () => {
    if (hoveredAsset === "etfs") return { pct: depotWerte.etfs, label: "Welt-ETFs", color: colors.etfs };
    if (hoveredAsset === "aktien") return { pct: depotWerte.aktien, label: "Einzelaktien", color: colors.aktien };
    if (hoveredAsset === "krypto") return { pct: depotWerte.krypto, label: "Krypto", color: colors.krypto };
    return { pct: 100, label: "Investiertes Depot", color: "#efe7dd" };
  };
  const centerData = getCenterText();
  const circumference = 2 * Math.PI * 40;
  const kryptoOffset = 0;
  const aktienOffset = -((depotWerte.krypto / 100) * circumference);
  const etfOffset = -(((depotWerte.krypto + depotWerte.aktien) / 100) * circumference);

  const inflationRate = 0.03;
  const etfRate = 0.08;
  const kaufkraft = Math.round(startkapital / Math.pow(1 + inflationRate, calcYears));
  const etfWertReal = Math.round(startkapital * Math.pow((1 + etfRate) / (1 + inflationRate), calcYears));

  const faqs = [
    { question: "Brauche ich finanzielles Vorwissen?", answer: "Nein, jeder fängt mal an. Wir bauen dein Wissen von Grund auf gemeinsam auf. Du lernst Schritt für Schritt, wie du dein Geld planst und anfängst zu investieren." },
    { question: "Ist das hier Anlageberatung?", answer: "Nein. Ich biete keine Anlageberatung an. Ich teile hier meinen eigenen Weg, meine Erfahrungen und meine Struktur – transparent und verständlich, damit du deine eigenen Entscheidungen triffst." },
    { question: "Gibt es ein Abo oder eine Community?", answer: "Nein, kein Abo. Du kannst alle kostenlosen Rechner, den Budgetplaner, den Newsletter und den Einstieg ins Finanz-Dashboard ohne Bindung nutzen. Das Mentoring ist eine zeitlich begrenzte persönliche Begleitung." },
    { question: "Wie viel Startkapital brauche ich?", answer: "Vermögensaufbau funktioniert auch mit kleinen Beträgen. Du kannst bereits ab 25 € oder 50 € im Monat einen Sparplan einrichten. Wichtig ist vor allem, sauber anzufangen und dranzubleiben." },
    { question: "Für wen ist das Mentoring gedacht?", answer: "Für alle, die keine Zeit für teures Ausprobieren verlieren möchten. Du bekommst eine klare Reihenfolge, ein sauber aufgesetztes Fundament und eine Struktur, die zu deinem Alltag passt." },
    { question: "In welche Anlageklassen investierst du langfristig – und welche besprechen wir?", answer: "Mein Kern besteht aus weltweiten ETFs. Als Satelliten kommen ausgewählte Qualitätsaktien (Fokus auf Cashflows und Dividenden) sowie ein kleiner Teil Bitcoin/Krypto dazu. Im Mentoring schauen wir zusätzlich, wie Rücklagen, Anleihen oder eine Immobilie in dein Gesamtbild passen." },
    { question: "Wie läuft das Erstgespräch ab?", answer: "Ruhig, online und kostenlos (ca. 15–20 Minuten). Wir lernen uns kurz kennen, schauen wo du aktuell stehst und klären offen, ob das Mentoring für deine Situation sinnvoll ist – ohne Verkaufsdruck." },
    { question: "Was kostet das Mentoring?", answer: "Einmaliges Honorar auf Anfrage – kein Abo, keine laufenden Prozentgebühren und keine Provisionen. Was genau zu deinem Umfang passt, besprechen wir offen im kostenlosen Erstgespräch, bevor du dich entscheidest." },
    { question: "Wie viel Zeit brauche ich pro Woche – klappt das auch mit Schichtarbeit?", answer: "Du arbeitest in deinem eigenen Tempo, und unsere Termine richten sich nach deinem Kalender – auch abends oder passend zur Schicht. Es geht um ruhige, machbare Schritte für den Alltag statt um stundenlanges Börsen-Verfolgen." },
    { question: "Muss ich Passwörter oder Konto-Logins mit dir teilen?", answer: "Nein, niemals. Deine Zugangsdaten bleiben jederzeit allein bei dir, und du gibst jede Order selbst in deinem Depot auf. Im kostenlosen Finanz-Dashboard bleiben alle Eingaben lokal in deinem Browser gespeichert." },
  ];

  const renderCookieBanner = () => {
    if (!showCookieBanner) return null;
    return (
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Cookie-Einstellungen"
        className="wb-no-print fixed bottom-3 left-3 right-3 sm:bottom-6 sm:right-6 sm:left-auto z-[190] w-auto sm:w-full sm:max-w-lg max-h-[85vh] overflow-y-auto bg-[#111111]/95 backdrop-blur-xl border border-[#e0937a]/40 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(224,147,122,0.15)] p-5 sm:p-6 text-[#efe7dd]"
      >
        <div className="flex items-start gap-3 mb-3">
          <div className="w-9 h-9 rounded-lg bg-[#e0937a]/10 border border-[#e0937a]/30 flex items-center justify-center flex-shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-[#e0937a]" />
          </div>
          <div>
            <h3 className="font-serif-elegant text-lg sm:text-xl font-bold text-[#efe7dd] leading-snug">
              Privatsphäre & Cookie-Einstellungen
            </h3>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#e0937a] font-semibold mt-0.5">
              Yagibasan Capital
            </p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-gray-300 font-light leading-relaxed mb-4">
          Wir nutzen technisch notwendige Speicherungen für den sicheren Betrieb dieser Website. Optionale Komfort- oder Marketing-Funktionen aktivieren wir nur mit deiner ausdrücklichen Einwilligung. Mehr dazu findest du in unserer{" "}
          <a href="#datenschutz" className="text-[#e0937a] hover:underline transition-all">
            Datenschutzerklärung
          </a>
          {" "}und im{" "}
          <a href="#impressum" className="text-[#e0937a] hover:underline transition-all">
            Impressum
          </a>
          .
        </p>

        {showCookieSettings && (
          <div className="bg-[#1a1a1a] border border-white/10 rounded-lg p-4 mb-4 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/5">
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#efe7dd]">Technisch notwendig</p>
                <p className="text-[11px] sm:text-xs text-gray-400 font-light leading-relaxed mt-0.5">
                  Erforderlich für Grundfunktionen und die lokale Speicherung deiner Cookie-Auswahl.
                </p>
              </div>
              <span className="text-[10px] uppercase tracking-widest font-bold text-[#e0937a] bg-[#e0937a]/10 border border-[#e0937a]/30 px-2.5 py-1 rounded-sm whitespace-nowrap flex-shrink-0">
                Immer aktiv
              </span>
            </div>

            <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/5">
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#efe7dd]">Funktional & Komfort</p>
                <p className="text-[11px] sm:text-xs text-gray-400 font-light leading-relaxed mt-0.5">
                  Ermöglicht optionale Komfort- und lokale Speicherfunktionen für eine angenehmere Nutzung.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cookiePreferences.functional}
                aria-label="Funktionale Cookies umschalten"
                onClick={() =>
                  setCookiePreferences((prev) => ({
                    ...prev,
                    functional: !prev.functional,
                  }))
                }
                className={`w-11 h-6 rounded-full p-0.5 border transition-colors duration-300 flex-shrink-0 cursor-pointer ${
                  cookiePreferences.functional
                    ? "bg-[#e0937a]/25 border-[#e0937a]"
                    : "bg-[#111111] border-white/20"
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full transition-transform duration-300 ${
                    cookiePreferences.functional
                      ? "translate-x-5 bg-[#e0937a]"
                      : "translate-x-0 bg-gray-500"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#efe7dd]">Marketing & Externe Inhalte</p>
                <p className="text-[11px] sm:text-xs text-gray-400 font-light leading-relaxed mt-0.5">
                  Optionale Einbindung externer Inhalte und Reichweiten- bzw. Marketingfunktionen.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cookiePreferences.marketing}
                aria-label="Marketing und externe Inhalte umschalten"
                onClick={() =>
                  setCookiePreferences((prev) => ({
                    ...prev,
                    marketing: !prev.marketing,
                  }))
                }
                className={`w-11 h-6 rounded-full p-0.5 border transition-colors duration-300 flex-shrink-0 cursor-pointer ${
                  cookiePreferences.marketing
                    ? "bg-[#e0937a]/25 border-[#e0937a]"
                    : "bg-[#111111] border-white/20"
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full transition-transform duration-300 ${
                    cookiePreferences.marketing
                      ? "translate-x-5 bg-[#e0937a]"
                      : "translate-x-0 bg-gray-500"
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleAcceptNecessaryCookies}
            className="w-full px-4 py-3 rounded-sm bg-[#1a1a1a] border border-[#e0937a] text-[#efe7dd] font-semibold text-xs sm:text-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] transition-all duration-300 cursor-pointer"
          >
            Nur notwendige
          </button>
          <button
            type="button"
            onClick={handleAcceptAllCookies}
            className="w-full px-4 py-3 rounded-sm bg-[#1a1a1a] border border-[#e0937a] text-[#efe7dd] font-semibold text-xs sm:text-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] transition-all duration-300 cursor-pointer"
          >
            Alle akzeptieren
          </button>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowCookieSettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs text-gray-300 hover:text-[#e0937a] transition-colors cursor-pointer bg-transparent border-0 p-1"
          >
            <Settings className="w-3.5 h-3.5 text-[#e0937a]" />
            <span>{showCookieSettings ? "Einstellungen ausblenden" : "Einstellungen anpassen"}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-300 ${
                showCookieSettings ? "rotate-180" : ""
              }`}
            />
          </button>

          {showCookieSettings && (
            <button
              type="button"
              onClick={handleSaveCustomCookies}
              className="w-full sm:w-auto px-5 py-2.5 rounded-sm bg-[#e0937a] text-[#1a1a1a] font-bold text-xs sm:text-sm hover:bg-[#efe7dd] transition-all duration-300 cursor-pointer"
            >
              Auswahl speichern
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderAuditModal = () => (
    <MentoringAuditModal
      isOpen={isModalOpen}
      isSubmitting={isSubmitting}
      isSuccess={isSuccess}
      auditConsent={auditConsent}
      onChangeAuditConsent={setAuditConsent}
      hasPreviousCalculator={Boolean(previousCalculator)}
      onReturnToPreviousCalculator={handleReturnToPreviousCalculator}
      onClose={handleCloseModal}
      onCloseCompletely={handleCloseModalCompletely}
      onOpenDatenschutz={saveScrollBeforeLegal}
      onSubmit={handleSubmit}
    />
  );

  if (currentPath === "#impressum") {
    return (
      <>
        <Impressum
          onOpenCookieSettings={handleOpenCookieSettings}
          onBackToFooter={handleReturnFromLegalToFooter}
          onLogoClick={handleReturnFromLegalToHero}
        />
        {renderCookieBanner()}
      </>
    );
  }
  if (currentPath === "#datenschutz") {
    return (
      <>
        <Datenschutz
          onOpenCookieSettings={handleOpenCookieSettings}
          onBackToFooter={handleReturnFromLegalToFooter}
          onLogoClick={handleReturnFromLegalToHero}
        />
        {renderCookieBanner()}
      </>
    );
  }
  if (isDashboardHash(currentPath)) {
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: `
          @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 300; src: url('/fonts/montserrat-v31-latin-300.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 400; src: url('/fonts/montserrat-v31-latin-regular.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 500; src: url('/fonts/montserrat-v31-latin-500.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 600; src: url('/fonts/montserrat-v31-latin-600.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Montserrat'; font-style: normal; font-weight: 700; src: url('/fonts/montserrat-v31-latin-700.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 400; src: url('/fonts/playfair-display-v40-latin-regular.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 600; src: url('/fonts/playfair-display-v40-latin-600.woff2') format('woff2'); }
          @font-face { font-display: swap; font-family: 'Playfair Display'; font-style: normal; font-weight: 700; src: url('/fonts/playfair-display-v40-latin-700.woff2') format('woff2'); }
        ` }} />
        <FinanzDashboard
          onBack={handleReturnFromDashboardToSection}
          onLogoClick={handleReturnFromDashboardToHero}
          onOpenAudit={() => {
            setPreviousCalculator(null);
            setIsModalOpen(true);
            document.body.style.overflow = "hidden";
          }}
        />
        <div className="wb-no-print hidden lg:block">
          <SiteFooter
            onOpenCookieSettings={handleOpenCookieSettings}
            onOpenInstallApp={openInstallAppGuide}
          />
        </div>
        {renderAuditModal()}
        {renderCookieBanner()}
        <InstallAppPrompt hasSidebar />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0c0b] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#0e0c0b] flex flex-col">
      <style dangerouslySetInnerHTML={{ __html: `
        /* montserrat-300 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 300;
          src: url('/fonts/montserrat-v31-latin-300.woff2') format('woff2');
        }
        /* montserrat-regular - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 400;
          src: url('/fonts/montserrat-v31-latin-regular.woff2') format('woff2');
        }
        /* montserrat-500 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 500;
          src: url('/fonts/montserrat-v31-latin-500.woff2') format('woff2');
        }
        /* montserrat-600 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 600;
          src: url('/fonts/montserrat-v31-latin-600.woff2') format('woff2');
        }
        /* montserrat-700 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 700;
          src: url('/fonts/montserrat-v31-latin-700.woff2') format('woff2');
        }
        /* montserrat-800 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Montserrat';
          font-style: normal;
          font-weight: 800;
          src: url('/fonts/montserrat-v31-latin-800.woff2') format('woff2');
        }

        /* playfair-display-regular - latin */
        @font-face {
          font-display: swap;
          font-family: 'Playfair Display';
          font-style: normal;
          font-weight: 400;
          src: url('/fonts/playfair-display-v40-latin-regular.woff2') format('woff2');
        }
        /* playfair-display-italic - latin */
        @font-face {
          font-display: swap;
          font-family: 'Playfair Display';
          font-style: italic;
          font-weight: 400;
          src: url('/fonts/playfair-display-v40-latin-italic.woff2') format('woff2');
        }
        /* playfair-display-600 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Playfair Display';
          font-style: normal;
          font-weight: 600;
          src: url('/fonts/playfair-display-v40-latin-600.woff2') format('woff2');
        }
        /* playfair-display-700 - latin */
        @font-face {
          font-display: swap;
          font-family: 'Playfair Display';
          font-style: normal;
          font-weight: 700;
          src: url('/fonts/playfair-display-v40-latin-700.woff2') format('woff2');
        }

        body { overflow-x: clip; }
        .font-serif-elegant { font-family: 'Playfair Display', serif; }
      `}} />

      {/* EIGENSTÄNDIGE SCROLL-PROGRESS-LEISTE */}
      {currentPath !== "#impressum" && currentPath !== "#datenschutz" && (
        <div
          aria-hidden="true"
          className={`fixed top-0 left-0 right-0 h-[2px] z-[110] bg-[#0a0a0a]/80 pointer-events-none overflow-hidden transition-opacity duration-150 ${
            scrollProgress > 0.005 ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className="h-full w-full origin-left bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd]"
            style={{ transform: `translate3d(0,0,0) scaleX(${scrollProgress})` }}
          />
        </div>
      )}

      {/* NAVBAR */}
      <nav
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-[100] pt-[env(safe-area-inset-top)] transition-[height,padding,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
          isScrolled
            ? "bg-[#100d0b]/[0.92] backdrop-blur-md shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]"
            : "bg-[#100d0b] border-b border-white/[0.04]"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
        />
        {/* DESKTOP NAVBAR (ab lg: / 1024px) */}
        <div
          className={`hidden lg:flex max-w-[1440px] mx-auto px-5 xl:px-12 items-center justify-between gap-4 xl:gap-6 transition-[height,padding,background-color,box-shadow] duration-300 ease-out ${
            isScrolled ? "h-16 lg:h-[72px]" : "h-24 lg:h-28"
          }`}
        >
          {/* Links: Icon + HighRes Kupfer-Wortmarke */}
          <a
            href="#"
            onClick={handleLogoClick}
            className="flex items-center gap-2.5 lg:gap-3 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 rounded-sm"
          >
            <img
              src="/Icon_Verlauf_HighRes.png"
              alt="Yagibasan Capital Icon"
              className={`object-contain shrink-0 transition-all duration-300 drop-shadow-[0_0_16px_rgba(224,147,122,0.36)] group-hover:drop-shadow-[0_0_20px_rgba(224,147,122,0.48)] ${
                isScrolled ? "h-8 w-8 lg:h-9 lg:w-9" : "h-11 w-11 lg:h-12 lg:w-12"
              }`}
            />
            <span
              className={`relative top-[6px] lg:top-[7px] block overflow-hidden shrink-0 transition-[height,width] duration-300 aspect-[2.765/1] ${
                isScrolled ? "h-7 lg:h-[30px]" : "h-10 lg:h-[44px]"
              }`}
            >
              <img
                src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
                alt="Yagibasan Capital"
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[114.3%] max-w-none h-auto pointer-events-none select-none transition-all duration-300"
              />
            </span>
          </a>

          {/* Mitte: 7 ruhige Text-Links mit feiner Kupfer-Unterstreichung */}
          <div className="flex items-center gap-3.5 xl:gap-6 min-w-0">
            <a
              href="#about"
              onClick={(e) => handleMenuAnchorClick(e, "#about")}
              className={`relative py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                activeSection === "#about"
                  ? "text-[#e9a892] after:scale-x-100"
                  : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
              }`}
            >
              Über mich
            </a>

            <a
              href="#vergleich"
              onClick={(e) => handleMenuAnchorClick(e, "#vergleich")}
              className={`relative py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                activeSection === "#vergleich"
                  ? "text-[#e9a892] after:scale-x-100"
                  : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
              }`}
            >
              Unterschied
            </a>

            {/* Leistungen Dropdown */}
            <div ref={desktopLeistungenRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsDesktopLeistungenOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      setIsDesktopRechnerOpen(false);
                      setIsMenuOpen(false);
                    }
                    return next;
                  });
                }}
                aria-expanded={isDesktopLeistungenOpen}
                aria-haspopup="true"
                className={`relative inline-flex items-center gap-1 py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap cursor-pointer bg-transparent border-0 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                  isDesktopLeistungenOpen ||
                  desktopLeistungenItems.some((item) => activeSection === item.href)
                    ? "text-[#e9a892] after:scale-x-100"
                    : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
                }`}
              >
                <span>Leistungen</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    isDesktopLeistungenOpen ? "rotate-180 text-[#e9a892]" : "opacity-80"
                  }`}
                />
              </button>
              {isDesktopLeistungenOpen && (
                <div
                  role="menu"
                  aria-label="Leistungen auswählen"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-4 bg-[#100d0b]/[0.96] backdrop-blur-md border border-white/[0.08] rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] min-w-[270px] z-[120]"
                >
                  <div
                    aria-hidden="true"
                    className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/55 to-transparent"
                  />
                  <div className="p-2">
                    {desktopLeistungenItems.map((item) => {
                      const isActive = activeSection === item.href;
                      return (
                        <a
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          onClick={(e) => handleMenuAnchorClick(e, item.href)}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg transition-colors duration-200 ${
                            isActive
                              ? "text-[#e9a892] bg-[#e0937a]/10"
                              : "text-[#d6cec3] hover:text-[#efe7dd] hover:bg-white/[0.05]"
                          }`}
                        >
                          <span className="flex flex-col min-w-0">
                            <span className="text-[13px] font-medium leading-tight">
                              {item.label}
                            </span>
                            <span className="text-[11px] text-[#9b9389] mt-0.5 leading-snug whitespace-nowrap">
                              {item.desc}
                            </span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        </a>
                      );
                    })}
                    <div className="my-1.5 border-t border-white/[0.08]" />
                    <a
                      href="#finanz-dashboard"
                      role="menuitem"
                      onClick={(e) => handleMenuAnchorClick(e, "#finanz-dashboard")}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors duration-200 ${
                        activeSection === "#finanz-dashboard"
                          ? "text-[#e9a892] bg-[#e0937a]/10"
                          : "text-[#e9a892] hover:bg-[#e0937a]/[0.12] hover:text-[#f3c1ae]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                        <span>Dashboard im Überblick</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenDashboard}
              className="relative inline-flex items-center gap-1.5 py-1 text-[12px] xl:text-[13px] font-medium tracking-[0.03em] xl:tracking-[0.06em] text-[#e9a892] hover:text-[#f3c1ae] transition-colors duration-200 whitespace-nowrap cursor-pointer bg-transparent border-0 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-300 after:ease-out"
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
              <span>Dashboard</span>
            </button>

            {/* Rechner Dropdown (Desktop) */}
            <div ref={desktopRechnerRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsDesktopRechnerOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      setIsDesktopLeistungenOpen(false);
                      setIsMenuOpen(false);
                    }
                    return next;
                  });
                }}
                aria-expanded={isDesktopRechnerOpen}
                aria-haspopup="true"
                className={`relative inline-flex items-center gap-1 py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap cursor-pointer bg-transparent border-0 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                  isDesktopRechnerOpen ||
                  activeSection === "#rechner" ||
                  activeSection === "#rechner-hub"
                    ? "text-[#e9a892] after:scale-x-100"
                    : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
                }`}
              >
                <span>Rechner</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    isDesktopRechnerOpen ? "rotate-180 text-[#e9a892]" : "opacity-80"
                  }`}
                />
              </button>
              {isDesktopRechnerOpen && (
                <div
                  role="menu"
                  aria-label="Rechner auswählen"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-4 bg-[#100d0b]/[0.96] backdrop-blur-md border border-white/[0.08] rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] min-w-[260px] z-[120]"
                >
                  <div
                    aria-hidden="true"
                    className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/55 to-transparent"
                  />
                  <div className="p-2">
                    {[
                      { label: "Brutto-Netto-Rechner", icon: Wallet, handler: handleOpenBruttoNetto },
                      { label: "Budget-Rechner", icon: PieChart, handler: handleOpenBudgetRechner },
                      { label: "Zinseszins-Rechner", icon: LineChart, handler: handleOpenEtfRechner },
                      { label: "Freiheits-Rechner", icon: Compass, handler: handleOpenFreiheitsRechner },
                      { label: "Vermögens-Check", icon: BarChart, handler: handleOpenWealthRank },
                      { label: "Generationen-Rechner", icon: TrendingUp, handler: handleOpenGenerationenRechner },
                    ].map((calc) => {
                      const CalcIcon = calc.icon;
                      return (
                        <button
                          key={calc.label}
                          type="button"
                          role="menuitem"
                          onClick={calc.handler}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13px] text-[#d6cec3] hover:text-[#efe7dd] hover:bg-white/[0.05] transition-colors duration-200 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <CalcIcon className="w-4 h-4 shrink-0 text-[#e0937a]" />
                            <span>{calc.label}</span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <a
              href="#pakete"
              onClick={(e) => handleMenuAnchorClick(e, "#pakete")}
              className={`relative py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                activeSection === "#pakete"
                  ? "text-[#e9a892] after:scale-x-100"
                  : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
              }`}
            >
              Preise
            </a>

            <a
              href="#faq"
              onClick={(e) => handleMenuAnchorClick(e, "#faq")}
              className={`relative py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                activeSection === "#faq"
                  ? "text-[#e9a892] after:scale-x-100"
                  : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
              }`}
            >
              FAQ
            </a>
          </div>

          {/* Rechts: Edler Dashboard-Kupfer-CTA */}
          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#e0937a] px-4 text-xs font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition-[background-color,color] duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
          >
            <span>Kostenloses Erstgespräch</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>

        {/* MOBILE / TABLET NAVBAR (< lg: / bis 1023px) */}
        <div
          className={`flex lg:hidden items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 md:px-10 transition-[height,padding,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
            isScrolled ? "py-2" : "py-2.5 sm:py-3.5"
          }`}
        >
          {/* Links: Icon + kompakte Wortmarke ohne Unterzeile (Überlaufschutz < 345px) */}
          <a
            href="#"
            onClick={handleLogoClick}
            className="flex shrink-0 items-center gap-2 min-[385px]:gap-2.5 hover:opacity-95 transition-opacity"
          >
            <img
              src="/Icon_Verlauf_HighRes.png"
              alt="Yagibasan Capital"
              className={`object-contain shrink-0 transition-all duration-300 drop-shadow-[0_0_16px_rgba(224,147,122,0.38)] ${
                isScrolled
                  ? "h-[30px] w-[30px] min-[385px]:h-8 min-[385px]:w-8"
                  : "h-8 w-8 min-[385px]:h-9 min-[385px]:w-9 sm:h-10 sm:w-10"
              }`}
            />
            <span
              aria-hidden="true"
              className={`hidden min-[345px]:block relative overflow-hidden shrink-0 aspect-[4.16/1] transition-[height,width] duration-300 ${
                isScrolled
                  ? "h-[15px] min-[385px]:h-[17px] sm:h-[20px]"
                  : "h-[16px] min-[385px]:h-[18.5px] sm:h-[22px]"
              }`}
            >
              <img
                src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
                alt=""
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[44.3%] w-[114.3%] max-w-none h-auto pointer-events-none select-none"
              />
            </span>
          </a>

          {/* Rechts: Erstgespräch-CTA (ruhig im Hero, voll ab scrollY >= 420) + ruhiger Menü-Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenModal}
              className={`inline-flex h-[34px] sm:h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 sm:px-4 text-xs transition-[background-color,border-color,color,box-shadow] duration-300 ease-out motion-reduce:transition-none cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                isMobileHeroCalm
                  ? "border border-[#e0937a]/50 bg-[#e0937a]/[0.09] text-[#f3c1ae] font-semibold shadow-none hover:bg-[#e0937a]/[0.16] hover:border-[#e0937a]/75"
                  : "border border-transparent bg-[#e0937a] text-[#1a1a1a] font-bold shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3]"
              }`}
            >
              <span>
                <span className="hidden sm:inline">Kostenloses </span>Erstgespräch
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                aria-haspopup="dialog"
                aria-label={isMenuOpen ? "Navigationsmenü schließen" : "Navigationsmenü öffnen"}
                className={`inline-flex h-[34px] sm:h-9 items-center gap-1.5 whitespace-nowrap text-xs font-medium rounded-lg border transition-[background-color,border-color,color] duration-200 cursor-pointer px-2.5 min-[385px]:px-3 ${
                  isMenuOpen
                    ? "border-[#e0937a] text-[#e9a892] bg-[#e0937a]/10"
                    : "border-[#e0937a]/25 text-[#efe7dd]/90 bg-white/[0.025] hover:border-[#e0937a]/60 hover:text-[#e9a892] hover:bg-[#e0937a]/10"
                }`}
              >
                {isMenuOpen ? (
                  <X className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                ) : (
                  <Menu className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                )}
                <span>Menü</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* VOLLBREITES MOBILES FULLSCREEN-MENÜ (< lg:, 3 ruhige Gruppen) */}
      {isMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobiles Navigationsmenü"
          className="lg:hidden fixed inset-0 z-[150] flex h-[100dvh] w-full flex-col bg-[#100d0b] text-[#efe7dd] pt-[env(safe-area-inset-top)]"
        >
          {/* Kopfzeile mit Logo + × Schließen */}
          <div className="relative flex shrink-0 items-center justify-between gap-3 px-3 sm:px-6 md:px-10 py-2.5 sm:py-3.5">
            <a
              href="#"
              onClick={handleLogoClick}
              className="flex shrink-0 items-center gap-2.5 hover:opacity-95 transition-opacity"
            >
              <img
                src="/Icon_Verlauf_HighRes.png"
                alt="Yagibasan Capital"
                className="h-9 w-9 sm:h-10 sm:w-10 object-contain shrink-0 drop-shadow-[0_0_16px_rgba(224,147,122,0.38)]"
              />
              <span
                aria-hidden="true"
                className="relative block overflow-hidden shrink-0 aspect-[4.16/1] h-[19px] sm:h-[22px]"
              >
                <img
                  src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
                  alt=""
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[44.3%] w-[114.3%] max-w-none h-auto pointer-events-none select-none"
                />
              </span>
            </a>
            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              aria-label="Navigationsmenü schließen"
              className="inline-flex h-[34px] sm:h-9 items-center gap-1.5 rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/10 px-3 text-xs font-medium text-[#e9a892] hover:bg-[#e0937a]/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
              <span>Schließen</span>
            </button>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
            />
          </div>

          {/* Scrollbarer Mittelteil: Gruppe 1 & Gruppe 2 */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 space-y-6">
            {/* Gruppe 1: Direkt ausprobieren */}
            <div className="space-y-2">
              <p className="px-1 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#e0937a]/80">
                Direkt ausprobieren
              </p>

              <button
                type="button"
                onClick={handleOpenDashboard}
                className="w-full flex min-h-[50px] items-center justify-between rounded-xl border border-[#e0937a]/40 bg-gradient-to-r from-[#e0937a]/[0.16] to-[#e0937a]/[0.06] px-4 py-3 text-sm font-semibold text-[#f4ede3] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-4 h-4 shrink-0 text-[#e0937a]" />
                  <span>Dashboard öffnen</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-[#e0937a]" />
              </button>

              {/* Rechner-Akkordeon (alle 6 Rechner + Inflation vs. Investieren) */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isMobileRechnerOpen}
                  onClick={() => setIsMobileRechnerOpen((prev) => !prev)}
                  className="w-full flex min-h-[48px] items-center justify-between px-4 py-3 text-sm font-medium text-[#f4ede3] hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Calculator className="w-4 h-4 shrink-0 text-[#e0937a]" />
                    <span>Rechner</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                      isMobileRechnerOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isMobileRechnerOpen && (
                  <div className="border-t border-white/[0.06] bg-[#0b0908]/60 py-1">
                    {[
                      { label: "Brutto-Netto-Rechner", icon: Wallet, handler: handleOpenBruttoNetto },
                      { label: "Budget-Rechner", icon: PieChart, handler: handleOpenBudgetRechner },
                      { label: "Zinseszins-Rechner", icon: LineChart, handler: handleOpenEtfRechner },
                      { label: "Freiheits-Rechner", icon: Compass, handler: handleOpenFreiheitsRechner },
                      { label: "Vermögens-Check", icon: BarChart, handler: handleOpenWealthRank },
                      { label: "Generationen-Rechner", icon: TrendingUp, handler: handleOpenGenerationenRechner },
                    ].map((calc) => {
                      const CalcIcon = calc.icon;
                      return (
                        <button
                          key={calc.label}
                          type="button"
                          onClick={calc.handler}
                          className="w-full flex min-h-[44px] items-center justify-between pl-10 pr-4 py-2 text-[13.5px] font-medium text-[#d6cec3] hover:bg-[#e0937a]/10 hover:text-[#f4ede3] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <CalcIcon className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                            <span className="truncate">{calc.label}</span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
                        </button>
                      );
                    })}
                    <a
                      href="#rechner"
                      onClick={(e) => handleMenuAnchorClick(e, "#rechner")}
                      className={`w-full flex min-h-[44px] items-center justify-between pl-10 pr-4 py-2 text-[13.5px] font-medium transition-colors ${
                        activeSection === "#rechner"
                          ? "text-[#e9a892] bg-[#e0937a]/10"
                          : "text-[#d6cec3] hover:bg-[#e0937a]/10 hover:text-[#f4ede3]"
                      }`}
                    >
                      <span className="truncate">Inflation vs. Investieren</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
                    </a>
                  </div>
                )}
              </div>

              <a
                href="#budgetplaner"
                onClick={(e) => handleMenuAnchorClick(e, "#budgetplaner")}
                className={`w-full flex min-h-[48px] items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-sm font-medium transition-colors ${
                  activeSection === "#budgetplaner"
                    ? "text-[#e9a892] border-[#e0937a]/35 bg-[#e0937a]/10"
                    : "text-[#f4ede3] hover:bg-white/[0.04]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#e0937a]" />
                  <span>Budgetplaner</span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[#8a817c]" />
              </a>
            </div>

            {/* Gruppe 2: Infos & Preise */}
            <div className="space-y-1">
              <p className="px-1 pb-1 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#8a817c]">
                Infos &amp; Preise
              </p>

              <a
                href="#about"
                onClick={(e) => handleMenuAnchorClick(e, "#about")}
                className={`flex min-h-[48px] items-center justify-between rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  activeSection === "#about"
                    ? "text-[#e9a892] bg-[#e0937a]/10"
                    : "text-[#efe7dd] hover:bg-white/[0.04]"
                }`}
              >
                <span>Über mich</span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[#8a817c]" />
              </a>

              {/* Leistungen-Akkordeon (16 Module, Passt das zu dir?, Der Ablauf, Der Unterschied, Mein Depot-Einblick, Dashboard im Überblick) */}
              <div className="rounded-lg overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isMobileLeistungenOpen}
                  onClick={() => setIsMobileLeistungenOpen((prev) => !prev)}
                  className={`w-full flex min-h-[48px] items-center justify-between px-3 py-2.5 text-[15px] font-medium transition-colors cursor-pointer ${
                    isMobileLeistungenOpen
                      ? "text-[#e9a892] bg-white/[0.04]"
                      : "text-[#efe7dd] hover:bg-white/[0.04]"
                  }`}
                >
                  <span>Leistungen</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                      isMobileLeistungenOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isMobileLeistungenOpen && (
                  <div className="border-l border-[#e0937a]/25 ml-4 my-1 pl-2 space-y-0.5">
                    {[
                      { label: "16 Module", href: "#mentoring" },
                      { label: "Passt das zu dir?", href: "#eignung" },
                      { label: "Der Ablauf", href: "#ablauf" },
                      { label: "Der Unterschied", href: "#vergleich" },
                      { label: "Mein Depot-Einblick", href: "#depot" },
                      { label: "Dashboard im Überblick", href: "#finanz-dashboard" },
                    ].map((sub) => (
                      <a
                        key={sub.href}
                        href={sub.href}
                        onClick={(e) => handleMenuAnchorClick(e, sub.href)}
                        className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-[14px] font-medium transition-colors ${
                          activeSection === sub.href
                            ? "text-[#e9a892] bg-[#e0937a]/10"
                            : "text-[#d6cec3] hover:text-[#f4ede3] hover:bg-white/[0.04]"
                        }`}
                      >
                        <span>{sub.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <a
                href="#pakete"
                onClick={(e) => handleMenuAnchorClick(e, "#pakete")}
                className={`flex min-h-[48px] items-center justify-between rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  activeSection === "#pakete"
                    ? "text-[#e9a892] bg-[#e0937a]/10"
                    : "text-[#efe7dd] hover:bg-white/[0.04]"
                }`}
              >
                <span>Preise</span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[#8a817c]" />
              </a>

              <a
                href="#faq"
                onClick={(e) => handleMenuAnchorClick(e, "#faq")}
                className={`flex min-h-[48px] items-center justify-between rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  activeSection === "#faq"
                    ? "text-[#e9a892] bg-[#e0937a]/10"
                    : "text-[#efe7dd] hover:bg-white/[0.04]"
                }`}
              >
                <span>FAQ</span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[#8a817c]" />
              </a>
            </div>
          </div>

          {/* Gruppe 3: Unten fixiert (Daumen-Zone) */}
          <div className="shrink-0 border-t border-white/[0.08] bg-[#100d0b] px-5 sm:px-8 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] space-y-2.5">
            <button
              type="button"
              onClick={(e) => {
                handleOpenModal(e);
                closeAllNavDropdowns();
              }}
              className="w-full inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#e0937a] px-4 text-sm font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition-[background-color,color] duration-200 cursor-pointer whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <div className="flex justify-center">
              <a
                href="#newsletter"
                onClick={(e) => handleMenuAnchorClick(e, "#newsletter")}
                className="inline-flex min-h-[36px] items-center justify-center px-3 text-xs font-medium text-[#b8aea5] hover:text-[#e9a892] transition-colors"
              >
                Newsletter
              </a>
            </div>
          </div>
        </div>
      )}

      {/* HERO SECTION (nahtlos unter fixed Navbar — kein Streifen!) */}
      <div>
      <section className="relative px-5 sm:px-6 pt-[calc(68px+1rem)] pb-6 sm:pt-[calc(76px+1.5rem)] sm:pb-12 lg:pt-[calc(132px+0.75rem)] lg:pb-4 overflow-hidden md:px-12 lg:px-24">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] sm:w-[700px] h-[400px] sm:h-[700px] bg-[#e0937a] rounded-full blur-[150px] sm:blur-[250px] opacity-10 pointer-events-none"></div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-8 sm:gap-10 lg:gap-12 xl:gap-16">
          <div className="w-full md:w-[56%] flex flex-col items-start text-left">
            <div className="lg:hidden flex justify-center w-full mb-2.5 sm:mb-4">
              <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-[88px] sm:w-44 md:w-56 h-auto object-contain drop-shadow-[0_10px_20px_rgba(224,147,122,0.15)]" />
            </div>
            <p className="w-full text-left text-[#e0937a] text-[9.5px] sm:text-xs md:text-sm font-bold tracking-[0.26em] sm:tracking-[0.4em] uppercase drop-shadow-[0_0_8px_rgba(224,147,122,0.4)] mb-2.5 sm:mb-4 lg:mb-[20px]">
              Werte für Generationen
            </p>
            
            <h1 className="mb-3 sm:mb-5 lg:mb-3">
              <span className="sr-only">Yagibasan Capital – Finanzielle Bildung &amp; Mentoring: </span>
              <span
                className="block font-serif-elegant font-normal text-[#efe7dd] text-[24px] sm:text-4xl md:text-[42px] xl:text-[52px] tracking-[-0.02em] leading-[1.12] text-balance"
                style={{ lineHeight: 1.12 }}
              >
                Über Geld spricht man nicht?
              </span>
              <span
                className="inline-block italic font-serif-elegant font-normal text-[31px] sm:text-5xl md:text-[48px] xl:text-[58px] bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2 -mb-2 sm:pb-2.5 sm:-mb-2.5 pr-2 leading-[1.2] mt-1 sm:mt-2.5 lg:mt-3 lg:whitespace-nowrap"
                style={{ lineHeight: 1.2 }}
              >
                Über Geld spricht man!
              </span>
            </h1>
            
            <div className="border-l-[2px] border-[#e0937a]/65 pl-3.5 pr-4 sm:pl-6 sm:pr-6 py-2 sm:py-3 lg:py-2 mb-3 sm:mb-5 lg:mb-3 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.22)]">
              <p className="text-[16px] sm:text-2xl xl:text-[26px] font-medium text-[#efe7dd] tracking-[-0.01em] leading-snug">Schön, dass du hier bist.</p>
              <p className="text-[13px] min-[400px]:text-[13.5px] sm:text-lg xl:text-xl font-medium text-[#e0937a] mt-0.5 sm:mt-1 leading-snug">Willkommen bei Yagibasan Capital.</p>
            </div>
            
            <p className="not-italic text-[13.5px] sm:text-base xl:text-[16.5px] text-[#cfc6ba] mb-4 sm:mb-6 lg:mb-4 leading-[1.55] sm:leading-[1.68] max-w-xl font-light">
              Jeder fängt mal an – ganz egal, ob du neu in der Finanzwelt bist oder dein Depot bereits läuft, hier bist du genau richtig. Bei Yagibasan Capital begleite ich dich Schritt für Schritt dabei, deine Finanzen zu strukturieren und langfristig in ETFs und Qualitätsaktien zu investieren.<br /><br />
              Starte direkt kostenlos im Finanz-Dashboard oder vereinbare ein unverbindliches Erstgespräch, damit wir gemeinsam deine nächsten Schritte besprechen.
            </p>
            
            <div className="flex flex-col w-full sm:flex-row gap-2.5 sm:gap-4">
              <button
                ref={heroDashboardBtnRef}
                id="hero-dashboard-cta"
                type="button"
                onClick={handleOpenDashboard}
                className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#e0937a] px-6 py-3 sm:px-7 sm:py-3.5 text-[14px] sm:text-[15px] font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                <span>Dashboard kostenlos starten</span>
                <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
              <a
                href="#"
                onClick={handleOpenModal}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#e0937a]/55 bg-transparent px-6 py-3 sm:px-7 sm:py-3.5 text-[14px] sm:text-[15px] font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e9a892] hover:-translate-y-0.5 transition-all duration-200 whitespace-nowrap"
              >
                Kostenloses Erstgespräch
              </a>
            </div>

            <div className="mt-3 sm:mt-3.5 w-full flex flex-col items-center sm:items-start gap-1">
              <a
                href="#budgetplaner"
                onClick={(e) => handleMenuAnchorClick(e, "#budgetplaner")}
                className="inline-flex items-center gap-1 text-[12px] sm:text-[12.5px] font-medium text-[#e9a892]/90 hover:text-[#f3c1ae] transition-colors whitespace-nowrap"
              >
                <span>Oder erst den kostenlosen Budgetplaner nutzen</span>
                <span aria-hidden="true">→</span>
              </a>
              <p className="text-[10.5px] sm:text-[11px] text-[#c4bbb0] tracking-[0.02em]">
                Ohne Login · Lokal im Browser · Kostenlos testen
              </p>
            </div>
          </div>
          
          <div className="w-full md:w-[44%] relative flex justify-center md:justify-end mt-14 sm:mt-6 md:mt-0">
            <div className="relative w-full max-w-[224px] sm:max-w-md lg:max-h-[66vh] lg:w-auto aspect-[4/5] sm:aspect-[3/4]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 rounded-t-full bg-[radial-gradient(ellipse_at_center,rgba(224,147,122,0.12),transparent_68%)] blur-2xl"
              />
              <div className="relative w-full h-full rounded-t-[10rem] ring-1 ring-[#e0937a]/20 border border-[#e0937a]/15 hover:ring-[#e0937a]/40 overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] flex flex-col items-center justify-center bg-[#0e0c0b] group transition-all duration-500">
                <img src="/IMG-20260516-WA0035.jpg" alt="Burak Yagibasan" className="w-full h-full object-cover object-[38%_center] brightness-[0.93] contrast-[1.03] saturate-[0.96] group-hover:scale-105 transition-transform duration-700" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-t-[10rem] shadow-[inset_0_0_46px_16px_rgba(14,12,11,0.74),inset_0_-38px_42px_-12px_rgba(14,12,11,0.8)] bg-[radial-gradient(ellipse_at_center,transparent_54%,rgba(14,12,11,0.5)_100%)]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>

      {/* QUOTE 1 */}
      <div id="quote-buffett" className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-5 sm:py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-[16.5px] sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Wer heute im Schatten sitzt, hat vor langer Zeit einen Baum gepflanzt.“
          </p>
          <div className="mt-2.5 sm:mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              Warren Buffett
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {/* FINANZ-DASHBOARD SHOWCASE (Platz 2 direkt nach Hero) */}
      <FinanzDashboardShowcase
        onOpenDashboard={handleOpenDashboard}
        onOpenAudit={handleOpenModal}
      />

      {/* ABOUT ME */}
      <section
        id="about"
        aria-labelledby="about-heading"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#111] py-11 md:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        {/* Top- & Bottom-Kupfer-Hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        {/* Ambient Radial-Glow von links */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 55% 75% at 0% 40%, rgba(224,147,122,0.14), rgba(224,147,122,0.04) 40%, transparent 72%)",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-3 sm:mb-4">
              Der Gründer
            </p>
            <h2
              id="about-heading"
              className="font-serif-elegant text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#efe7dd] tracking-[-0.02em] leading-[1.12]"
            >
              Mein Name ist Burak.
            </h2>
            <p className="mt-3.5 sm:mt-5 lg:mt-6">
              <span className="inline-block italic font-serif-elegant text-[21px] sm:text-[26px] pb-2.5 -mb-2.5 pr-2 leading-[1.22] bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)]">
                Ich bin der Gründer von Yagibasan Capital.
              </span>
            </p>

            {/* Hervorgehobene Zitat-Karte im Yagibasan-Look */}
            <blockquote className="mt-6 lg:mt-10 relative rounded-r-2xl rounded-l-[2px] border border-white/[0.07] border-l-[3px] border-l-[#e0937a] bg-gradient-to-r from-[#e0937a]/[0.09] via-[#151210]/85 to-[#11100f]/75 p-4 sm:p-7 backdrop-blur-sm shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85),-8px_0_32px_-12px_rgba(224,147,122,0.28)] transition-all duration-300 ease-out hover:border-l-[#f3c1ae] hover:shadow-[0_20px_55px_-18px_rgba(0,0,0,0.9),-10px_0_40px_-10px_rgba(224,147,122,0.42)]">
              <span
                aria-hidden="true"
                className="block text-[#e0937a]/80 text-2xl sm:text-3xl leading-none mb-1.5 sm:mb-2 font-serif-elegant"
              >
                „
              </span>
              <p className="font-serif-elegant italic text-[16px] sm:text-[19px] leading-[1.52] sm:leading-[1.6] text-[#efe7dd]/95">
                Generationenübergreifender Wohlstand beginnt damit, dass eine einzige Person in der Familie beschließt, es jetzt unbequem zu haben, damit es alle nach ihr später bequem haben können.
              </p>
              <footer className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-white/[0.07] text-[10.5px] sm:text-[11px] font-medium tracking-[0.22em] uppercase text-[#e9a892]">
                — Werte für Generationen
              </footer>
            </blockquote>
          </div>

          <div className="relative lg:col-span-7 lg:pt-8 lg:pl-12 not-italic text-[14.5px] sm:text-[16px] leading-[1.68] sm:leading-[1.78] text-[#d8d0c5] font-light space-y-4 sm:space-y-5">
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute left-0 top-2 bottom-2 w-px bg-gradient-to-b from-transparent via-[#e0937a]/35 to-transparent"
            />
            <p>
              Und ja, ich bin Angestellter – genau wie die meisten, die diese Zeilen lesen. Ich kenne den Wecker am Morgen, die Abzüge auf dem Gehaltszettel und das Gefühl, wie die Inflation deine harte Arbeit jeden Tag ein Stück mehr entwertet.
            </p>
            <p>
              Ich war an exakt dem Punkt, an dem du heute vielleicht stehst. Ich habe nach den traditionellen Regeln gespielt: Geh zur Schule, leiste gute Arbeit, spar dein Geld auf dem Tagesgeldkonto. Bis ich gemerkt habe, dass man so auf der Stelle tritt.
            </p>
            <p>
              Ich habe mir ohne Erbe und neben meinem Vollzeitjob ein solides finanzielles Fundament aufgebaut. Nicht durch Glück oder riskante Wetten, sondern durch konsequente Entscheidungen, klare Regeln und ein Verständnis dafür, wie Geld langfristig arbeitet.
            </p>
            <p>
              Weil mein Weg dorthin am Anfang durch viel Ausprobieren unnötig teuer und nervenaufreibend war, möchte ich meine Erfahrung heute mit dir teilen. Damit du direkt von Beginn an entspannt und richtig an die Sache rangehst.
            </p>
            <div className="pt-2">
              <a
                href="#vergleich"
                onClick={(e) => handleMenuAnchorClick(e, "#vergleich")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#e9a892] hover:text-[#f3c1ae] transition-colors"
              >
                <span>Was genau anders läuft als bei der Bank</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* MEINE MISSION */}
      <section
        id="mission"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 md:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden"
      >
        {/* Ambient Radial-Glow von links */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 50% 75% at 0% 45%, rgba(224,147,122,0.12), rgba(224,147,122,0.03) 42%, transparent 72%)",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-3 sm:mb-4">
              Meine Mission
            </h2>
            <h3 className="font-serif-elegant text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#efe7dd] tracking-[-0.02em] leading-[1.15]">
              Mein Ziel ist es, die Aktionärsquote in Deutschland von aktuell{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-0.5 leading-[1.22]">
                ca. 20 %
              </span>{" "}
              deutlich zu steigern.
            </h3>
            <div className="border-l border-[#e0937a]/45 pl-4 sm:pl-5 mt-5 sm:mt-7">
              <p className="not-italic text-[14.5px] sm:text-[16px] leading-[1.68] sm:leading-[1.78] text-[#d8d0c5] font-light">
                Ich möchte dir zeigen, wie du deine Finanzen selbstbewusst in die eigene Hand nimmst. Komplett unabhängig, ehrlich und auf Augenhöhe. Ohne kompliziertes Fachwissen, dafür mit klaren, machbaren Schritten für deinen Alltag.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-white/[0.06]">
            {[
              {
                icon: UserCheck,
                title: "Individuelle Strategie",
                text: "Wünsche, Ziele und Sicherheitsbedürfnisse sind verschieden. Ich baue mit dir kein Standard-Portfolio, sondern eine Struktur, die zu deinem Leben und Einkommen passt.",
              },
              {
                icon: ShieldCheck,
                title: "100 % Unabhängigkeit",
                text: "Keine Produktprovisionen, keine Banken im Hintergrund. Reine Finanzbildung ohne Produktverkauf.",
              },
              {
                icon: Settings,
                title: "Struktur & Umsetzung",
                text: "Ich rede nicht nur – wir setzen gemeinsam um. Von der Budget-Ordnung bis zur sauberen Depot-Einrichtung begleite ich dich durch jeden Schritt.",
              },
              {
                icon: MessageCircle,
                title: "Direkter Draht",
                text: "Bei Fragen oder Unsicherheiten im Markt stehe ich dir zur Seite. Schnelle, ehrliche Antworten – kein anonymes Callcenter, keine Warteschleifen.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group relative flex gap-3.5 sm:gap-5 items-start py-3.5 sm:py-5 first:pt-0 last:pb-0 pl-4 -ml-4 rounded-r-xl transition-all duration-300 ease-out hover:bg-[#e0937a]/[0.04] before:content-[''] before:absolute before:left-0 before:top-4 before:bottom-4 before:w-[2px] before:bg-[#e0937a] before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100"
                >
                  <div className="mt-0.5 shrink-0 p-2.5 sm:p-3.5 rounded-xl border border-[#e0937a]/25 bg-[#e0937a]/[0.05] text-[#e0937a] transition-all duration-300 group-hover:border-[#e0937a]/60 group-hover:bg-[#e0937a]/[0.12] group-hover:shadow-[0_0_18px_rgba(224,147,122,0.22)]">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h4 className="text-[17px] sm:text-[19px] font-semibold text-[#efe7dd] mb-1 sm:mb-1.5 transition-colors duration-300 group-hover:text-[#f3c1ae]">
                      {item.title}
                    </h4>
                    <p className="not-italic text-[13.5px] sm:text-[14.5px] leading-[1.58] sm:leading-[1.68] text-[#d8d0c5] font-light">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
            <div className="pt-4 sm:pt-6">
              <a
                href="#vergleich"
                onClick={(e) => handleMenuAnchorClick(e, "#vergleich")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#e9a892] hover:text-[#f3c1ae] transition-colors"
              >
                <span>Den direkten Vergleich ansehen</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* WERTE-LEISTE (4 SPALTEN) */}
      <section
        id="werte-leiste"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-7 md:py-10 lg:py-12 bg-[#121110]/80 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-y-5 sm:gap-y-8 gap-x-4 lg:gap-0 lg:divide-x lg:divide-white/[0.08]">
          {[
            {
              title: "16 Module",
              subtitle: (
                <>
                  Strukturiert{" "}
                  <br className="sm:hidden" />
                  von Grund auf
                </>
              ),
            },
            {
              title: "Unabhängig",
              subtitle: (
                <>
                  Keine Banken,{" "}
                  <br className="sm:hidden" />
                  keine Provisionen
                </>
              ),
            },
            {
              title: "Persönlich",
              subtitle: (
                <>
                  Direkt &amp; in{" "}
                  <br className="sm:hidden" />
                  deinem Tempo
                </>
              ),
            },
            {
              title: "Klartext",
              subtitle: (
                <>
                  Über Geld{" "}
                  <br className="sm:hidden" />
                  spricht man
                </>
              ),
            },
          ].map((stat) => (
            <div
              key={stat.title}
              className="px-1 sm:px-4 lg:px-5 flex flex-col justify-center items-center text-center"
            >
              <h4 className="font-serif-elegant font-medium text-[21px] sm:text-[28px] lg:text-[30px] leading-[1.2] pb-1 bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(224,147,122,0.16)] whitespace-nowrap">
                {stat.title}
              </h4>
              <p className="text-[10.5px] sm:text-[11px] tracking-[0.13em] xl:tracking-[0.15em] uppercase text-[#c9c1b7] mt-2 leading-relaxed lg:whitespace-nowrap">
                {stat.subtitle}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* VERGLEICH: BANK VS. YAGIBASAN CAPITAL */}
      <section
        id="vergleich"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 md:py-24 lg:pt-8 lg:pb-6 px-5 sm:px-6 md:px-12 lg:px-16 bg-[#1a1a1a] overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(224,147,122,0.08)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="text-center mb-6 sm:mb-10 lg:mb-4">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-1.5">
              Der Unterschied
            </h2>
            <h3 className="font-serif-elegant text-3xl sm:text-4xl lg:text-[40px] font-semibold text-[#efe7dd] mb-2 sm:mb-2.5 leading-tight">
              Bank vs.{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Yagibasan Capital
              </span>
            </h3>
            <p className="text-gray-300 font-light text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              Was anders läuft, wenn niemand an einem Vertragsabschluss mitverdient.
            </p>
          </div>

          {(() => {
            const comparisonRows = [
              {
                topic: "Wer es bezahlt",
                bank: "Läuft meist über Provisionen, die in den Produkten versteckt sind.",
                yc: "Offen und vorher klar besprochen. Ich bekomme von keinem Anbieter einen Cent Provision.",
              },
              {
                topic: "Ziel des Gesprächs",
                bank: "Am Ende steht oft ein Abschluss für hauseigene Fonds oder Verträge.",
                yc: "Dir das Wissen mitgeben, dass du beim Sparen und Investieren selbst genau weißt, was du tust.",
              },
              {
                topic: "Laufende Folgekosten",
                bank: "Häufig jährliche Produktgebühren und Ausgabeaufschläge, die Rendite kosten.",
                yc: "Keine laufenden Gebühren und keine Vertragsbindung danach. Einmal gemeinsam aufgebaut, läuft alles eigenständig weiter.",
              },
              {
                topic: "Was du danach hast",
                bank: "Ein dicker Ordner voller Papier, den man selten wieder aufschlägt.",
                yc: "Dein eigenes Finanz-Dashboard, deinen Budgetplaner und ein tiefes Verständnis für Geld und Kapitalmärkte.",
              },
              {
                topic: "Wie das Gespräch läuft",
                bank: "Oft distanziert, mit vielen Fachwörtern und wenig Zeit.",
                yc: "Locker, ehrlich und verständlich – direkt im persönlichen Gespräch mit mir.",
              },
              {
                topic: "Wer entscheidet",
                bank: "Meist unterschreibt man das, was einem vorgelegt wird.",
                yc: "Du verstehst jeden Schritt selbst, bleibst von niemandem abhängig und verlässt dich auf dein eigenes Wissen.",
              },
            ];

            return (
              <>
                {/* Desktop: 3-Spalten-Tabelle */}
                <div className="hidden md:block max-w-6xl mx-auto border border-white/10 rounded-2xl overflow-hidden bg-[#111111] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.7)]">
                  <table className="w-full text-left border-collapse table-fixed">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0d0d0d]/80">
                        <th className="w-[21%] px-5 py-3 lg:py-2.5 text-[11px] font-bold tracking-[0.18em] uppercase text-[#b8b0a6]">
                          Thema
                        </th>
                        <th className="w-[36%] px-5 py-3 lg:py-2.5 text-[11px] font-bold tracking-[0.16em] uppercase text-[#b8b0a6]">
                          Bank &amp; Provisionsberatung
                        </th>
                        <th className="relative w-[43%] px-5 py-3 lg:py-2.5 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#e9a892] bg-gradient-to-b from-[#e0937a]/[0.10] to-[#e0937a]/[0.05] border-l border-[#e0937a]/30 shadow-[inset_0_1px_0_rgba(224,147,122,0.35)]">
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/60 to-transparent"
                          />
                          <span className="drop-shadow-[0_0_10px_rgba(224,147,122,0.28)]">
                            Yagibasan Capital
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.07]">
                      {comparisonRows.map((row) => (
                        <tr
                          key={row.topic}
                          className="transition-colors duration-200 hover:bg-white/[0.015]"
                        >
                          <td className="px-5 py-4 lg:py-2 align-top text-sm lg:text-[13.5px] font-medium text-[#efe7dd]/90 lg:leading-[1.42]">
                            {row.topic}
                          </td>
                          <td className="px-5 py-4 lg:py-2.5 align-top text-sm lg:text-[13.5px] font-normal text-[#d5cec4] leading-relaxed lg:leading-[1.48]">
                            {row.bank}
                          </td>
                          <td className="px-5 py-4 lg:py-2.5 align-top text-sm lg:text-[13.5px] font-normal text-[#efe7dd] leading-relaxed lg:leading-[1.48] bg-gradient-to-b from-[#e0937a]/[0.07] via-[#e0937a]/[0.03] to-[#e0937a]/[0.05] border-l border-[#e0937a]/30 hover:bg-none hover:bg-[#e0937a]/[0.11] hover:shadow-[inset_0_0_28px_rgba(224,147,122,0.14),inset_2px_0_0_rgba(224,147,122,0.75)] transition-all duration-300 ease-out">
                            {row.yc}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: Offene, schlanke Vergleichs-Zeilen (ohne Box-in-Box) */}
                <div className="md:hidden divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {comparisonRows.map((row) => (
                    <div key={row.topic} className="py-3.5">
                      <p className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-[#e0937a] mb-1.5">
                        {row.topic}
                      </p>
                      <p className="text-[12.5px] font-light text-[#bfb7ad] leading-[1.48]">
                        <span className="font-semibold text-[#d5cec4]">Bank:</span> {row.bank}
                      </p>
                      <p className="mt-2 border-l-2 border-[#e0937a]/80 pl-2.5 text-[13px] font-normal text-[#efe7dd] leading-[1.5]">
                        <span className="font-semibold text-[#e9a892]">Yagibasan:</span> {row.yc}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}

          {/* Schlanker 2-Zahlen-Faktenstreifen */}
          <div className="mt-5 lg:mt-3 max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10 rounded-xl border border-white/10 bg-[#111111]/80">
            <div className="px-3.5 py-3.5 sm:px-6 sm:py-6 lg:py-3.5 lg:px-5 flex flex-row items-center gap-3 sm:gap-5">
              <span className="w-[108px] min-[390px]:w-[114px] sm:w-auto font-serif-elegant text-[23px] min-[390px]:text-[26px] sm:text-4xl lg:text-[32px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap shrink-0 leading-none">
                ~1 : 233
              </span>
              <p className="min-w-0 flex-1 text-[11.5px] min-[390px]:text-xs sm:text-[13px] font-light text-[#d5cec4] leading-[1.42] lg:leading-[1.45]">
                Verhältnis von Honorar-Finanzanlagenberatern zu provisionsbasierten Vermittlern in&nbsp;Deutschland (Quelle:&nbsp;DIHK&#8209;Register).
              </p>
            </div>
            <div className="px-3.5 py-3.5 sm:px-6 sm:py-6 lg:py-3.5 lg:px-5 flex flex-row items-center gap-3 sm:gap-5">
              <span className="w-[108px] min-[390px]:w-[114px] sm:w-auto font-serif-elegant text-[23px] min-[390px]:text-[26px] sm:text-4xl lg:text-[32px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap shrink-0 leading-none">
                ~36.000 €
              </span>
              <p className="min-w-0 flex-1 text-[11.5px] min-[390px]:text-xs sm:text-[13px] font-light text-[#d5cec4] leading-[1.42] lg:leading-[1.45]">
                Möglicher Kostenunterschied über 30&nbsp;Jahre bei 200&nbsp;€/Monat, 1,5&nbsp;% statt 0,2&nbsp;% Produktkosten p.&nbsp;a. und rund 5,6&nbsp;% Bruttorendite (vor&nbsp;Steuern, Modellrechnung).
              </p>
            </div>
          </div>

          <p className="text-[11px] text-gray-400 text-center mt-2.5 lg:mt-2 leading-relaxed">
            Reine Finanzbildung – keine Anlage- oder Honorarberatung im Sinne des § 34h GewO.
          </p>

          {/* Abschluss & CTA */}
          <p className="text-sm lg:text-[13.5px] text-[#cfc6ba] text-center mt-4 lg:mt-3 max-w-4xl mx-auto leading-relaxed lg:leading-[1.45]">
            „Am Ende ist es dein Geld. Mir ist wichtig, dass du selbst weißt, was du damit tust – und ein gutes Gefühl dabei hast.“
          </p>
          <div className="mt-4 lg:mt-3 flex justify-center">
            <button
              type="button"
              onClick={handleOpenModal}
              className="group min-h-[48px] lg:min-h-0 inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-7 py-3 lg:py-2.5 rounded-lg shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 text-sm sm:text-base lg:text-[14.5px] cursor-pointer whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
          <p className="text-xs text-gray-400 text-center mt-2 lg:mt-1.5">
            Unverbindlich · online · kein Verkaufsdruck.
          </p>
        </div>
      </section>

      {/* QUOTE 2 */}
      <div id="quote-naval" className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-5 sm:py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-[16.5px] sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Wohlstand bedeutet, Vermögenswerte zu besitzen, die verdienen, während man schläft.“
          </p>
          <div className="mt-2.5 sm:mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              Naval Ravikant
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {/* DEPOT */}
      <section
        id="depot"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 lg:py-12 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden bg-[#111]"
      >
        {/* Top- & Bottom-Kupfer-Hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.1)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-6 lg:mb-8">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2.5">
              Transparenz
            </h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[44px]">
              Mein{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Depot-Einblick
              </span>
            </h3>
            <p className="not-italic text-[14.5px] sm:text-[15px] leading-[1.6] text-[#cfc6ba] max-w-2xl mx-auto mt-3 font-light">
              Keine Geheimnisse. Hier siehst du die Verteilung meines eigenen Portfolios. Genau dieses Fundament nutze ich, um planbar Vermögen aufzubauen.
            </p>
          </div>
          <div className="flex flex-col lg:flex-row items-center justify-center gap-6 sm:gap-14 lg:gap-24">
            <div className="flex flex-col items-center text-center max-w-xs shrink-0">
              <div className="relative w-56 h-56 sm:w-80 sm:h-80 flex items-center justify-center group">
                <svg viewBox="0 0 100 100" className="-rotate-90 w-full h-full overflow-visible drop-shadow-[0_0_35px_rgba(224,147,122,0.25)]">
                  <circle cx="50" cy="50" r="40" stroke="#222" strokeWidth="8" fill="none" />
                  <circle cx="50" cy="50" r="40" stroke={colors.krypto} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.krypto / 100) * circumference} ${circumference}`} strokeDashoffset={kryptoOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "krypto" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "krypto" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(197,160,89,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)} />
                  <circle cx="50" cy="50" r="40" stroke={colors.aktien} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.aktien / 100) * circumference} ${circumference}`} strokeDashoffset={aktienOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "aktien" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "aktien" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(224,147,122,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)} />
                  <circle cx="50" cy="50" r="40" stroke={colors.etfs} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.etfs / 100) * circumference} ${circumference}`} strokeDashoffset={etfOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "etfs" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "etfs" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(239,231,221,0.6)]" : ""}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif-elegant tabular-nums transition-colors duration-500 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ color: centerData.color }}>{centerData.pct} %</span>
                  <span className="text-[8.5px] sm:text-[10.5px] tracking-[0.14em] sm:tracking-[0.22em] uppercase text-[#c4bbb0] mt-1 sm:mt-1.5 leading-tight max-w-[132px] sm:max-w-none transition-all duration-500">{centerData.label}</span>
                </div>
              </div>
              <div className="hidden lg:flex lg:flex-col lg:items-center">
                <p className="mt-5 text-[11.5px] text-[#c4bbb0] font-light leading-relaxed">
                  Notgroschen/Tagesgeld separat · Persönliche Aufteilung, keine Empfehlung zum Nachbauen.
                </p>
                <button
                  type="button"
                  onClick={handleOpenDashboard}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#e9a892] hover:text-[#f3c1ae] transition-colors cursor-pointer bg-transparent border-0 p-0"
                >
                  <span>Deine eigene Aufteilung im Dashboard prüfen</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
            <div className="w-full max-w-md flex flex-col">
              <div className="space-y-1 sm:space-y-1.5">
                <div className={`flex items-center justify-between py-2 sm:py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "etfs" ? "bg-[#efe7dd]/10 scale-[1.02] border-[#efe7dd]/40 shadow-[0_0_20px_rgba(239,231,221,0.15)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_8px_rgba(239,231,221,0.6)]" style={{ backgroundColor: colors.etfs }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "etfs" ? "text-white" : ""}`}>Welt-ETFs</span>
                  </div>
                  <span className="text-[#c9c1b7] font-bold tabular-nums text-sm sm:text-base">{depotWerte.etfs} %</span>
                </div>
                <div className={`flex items-center justify-between py-2 sm:py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "aktien" ? "bg-[#e0937a]/15 scale-[1.02] border-[#e0937a]/40 shadow-[0_0_20px_rgba(224,147,122,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(224,147,122,0.7)]" style={{ backgroundColor: colors.aktien }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "aktien" ? "text-[#e0937a]" : ""}`}>Einzelaktien</span>
                  </div>
                  <span className="text-[#c9c1b7] font-bold tabular-nums text-sm sm:text-base">{depotWerte.aktien} %</span>
                </div>
                <div className={`flex items-center justify-between py-2 sm:py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "krypto" ? "bg-[#c5a059]/15 scale-[1.02] border-[#c5a059]/40 shadow-[0_0_20px_rgba(197,160,89,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(197,160,89,0.7)]" style={{ backgroundColor: colors.krypto }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "krypto" ? "text-[#c5a059]" : ""}`}>Krypto</span>
                  </div>
                  <span className="text-gray-300 font-bold tabular-nums text-sm sm:text-base">{depotWerte.krypto} %</span>
                </div>
              </div>
              <div className="lg:hidden mt-3.5 text-center flex flex-col items-center">
                <p className="text-[11.5px] text-[#c4bbb0] font-light leading-relaxed max-w-xs">
                  Notgroschen/Tagesgeld separat · Persönliche Aufteilung, keine Empfehlung zum Nachbauen.
                </p>
                <button
                  type="button"
                  onClick={handleOpenDashboard}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#e9a892] hover:text-[#f3c1ae] transition-colors cursor-pointer bg-transparent border-0 p-0"
                >
                  <span>Deine eigene Aufteilung im Dashboard prüfen</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <div className="mt-4 lg:mt-4 bg-gradient-to-r from-[#e0937a]/15 to-transparent p-4 sm:p-5 lg:p-4 rounded-xl border border-[#e0937a]/30 shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.4)] relative overflow-hidden group hover:border-[#e0937a]/60 transition-colors">
                <Clock className="absolute -right-4 -top-4 w-20 h-20 sm:w-24 sm:h-24 text-[#e0937a] opacity-10 group-hover:scale-110 transition-transform duration-700" />
                <div className="relative z-10">
                  <h4 className="font-bold text-[#e0937a] tracking-wider uppercase text-xs sm:text-sm mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.3)]">Mein Ziel: Coast FIRE</h4>
                  <p className="text-xl sm:text-2xl font-serif-elegant text-[#efe7dd] mb-1">12. Juni 2030</p>
                  <p className="text-[11.5px] text-[#d8d0c5] font-light mb-3 lg:mb-2.5">Ab hier wächst das Depot rechnerisch von allein bis zur Rente.</p>
                  <div className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-4">
                    <div className="text-center min-w-0">
                      <div className="text-[16px] min-[390px]:text-lg sm:text-2xl md:text-3xl font-bold tabular-nums whitespace-nowrap bg-[#111] px-1 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Tage.toLocaleString("de-DE")}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#d8d0c5] uppercase mt-1 tracking-widest">Tage</div>
                    </div>
                    <div className="text-center min-w-0">
                      <div className="text-[16px] min-[390px]:text-lg sm:text-2xl md:text-3xl font-bold tabular-nums whitespace-nowrap bg-[#111] px-1 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Std}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#d8d0c5] uppercase mt-1 tracking-widest">Std</div>
                    </div>
                    <div className="text-center min-w-0">
                      <div className="text-[16px] min-[390px]:text-lg sm:text-2xl md:text-3xl font-bold tabular-nums whitespace-nowrap bg-[#111] px-1 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Min}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#d8d0c5] uppercase mt-1 tracking-widest">Min</div>
                    </div>
                    <div className="text-center min-w-0">
                      <div className="text-[16px] min-[390px]:text-lg sm:text-2xl md:text-3xl font-bold tabular-nums whitespace-nowrap bg-[#e0937a]/20 text-[#e0937a] px-1 sm:px-3 py-1 rounded border border-[#e0937a]/30 animate-pulse shadow-[0_0_20px_rgba(224,147,122,0.4)]">{timeLeft.Sek}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#e0937a] uppercase mt-1 tracking-widest">Sek</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3 lg:mt-3 px-4 py-3.5 sm:px-5 sm:py-4 lg:px-5 lg:py-3.5 border border-[#e0937a]/30 rounded-xl bg-gradient-to-r from-[#e0937a]/15 via-[#1a1a1a] to-[#111] flex justify-between items-center shadow-[0_10px_30px_rgba(224,147,122,0.2)] hover:shadow-[0_15px_40px_rgba(224,147,122,0.35)] hover:border-[#e0937a]/60 transition-all duration-500 relative overflow-hidden group">
                <div className="absolute inset-0 bg-[#e0937a] opacity-0 group-hover:opacity-5 transition-opacity duration-500"></div>
                <div className="relative z-10 pr-3">
                  <span className="block text-[10px] text-[#e0937a] font-bold uppercase tracking-widest mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.4)]">Langfristiges Ziel</span>
                  <span className="text-base sm:text-lg font-bold text-[#efe7dd]">Full FIRE Status</span>
                  <span className="block text-[11px] text-[#d8d0c5] font-light mt-0.5">Leben aus dem Kapitalertrag rechnerisch möglich.</span>
                </div>
                <span className="font-serif-elegant text-[#efe7dd] font-bold tabular-nums text-3xl sm:text-4xl drop-shadow-[0_0_15px_rgba(224,147,122,0.6)] relative z-10 shrink-0">2036</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INFLATION VS. INVESTIEREN (real vs. real, exakt gleicher Maßstab) */}
      <section
        id="rechner"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 lg:py-10 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#1a1a1a] border-t border-white/5 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-6 lg:mb-6">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Die nackte Mathematik
            </h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]">
              Das kostet dich{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                das Warten
              </span>
            </h3>
            <p className="text-[14px] sm:text-[14.5px] leading-[1.58] sm:leading-[1.6] text-[#d8d0c5] font-light max-w-2xl mx-auto mt-2.5">
              Beide Seiten in heutiger Kaufkraft gerechnet (nach ca. 3 % Inflation p. a., vor Steuern). So siehst du direkt, was aus <span className="text-[#efe7dd] font-semibold tabular-nums">{startkapital.toLocaleString("de-DE")} €</span> real wird:
            </p>
          </div>
          <div className="bg-[#111] rounded-2xl border border-white/10 p-4 sm:p-8 lg:px-8 lg:py-7 shadow-[0_10px_40px_rgba(0,0,0,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/50 via-transparent to-[#e0937a]"></div>
            <div className="flex flex-col items-center justify-center gap-3.5 sm:gap-4">
              <div className="flex flex-col items-center gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#b8b0a6]">Startbetrag</span>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5" role="group" aria-label="Startbetrag wählen">
                  {[5000, 10000, 25000].map((betrag) => (
                    <button
                      key={betrag}
                      type="button"
                      onClick={() => setStartkapital(betrag)}
                      className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full font-bold text-xs sm:text-sm tabular-nums transition-all duration-300 cursor-pointer ${
                        startkapital === betrag
                          ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.4)]"
                          : "bg-[#222] text-[#c9c1b7] hover:text-[#efe7dd] hover:bg-[#333]"
                      }`}
                    >
                      {betrag.toLocaleString("de-DE")} €
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-center gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#b8b0a6]">Zeitraum</span>
                <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5" role="group" aria-label="Anlagehorizont wählen">
                  {[5, 10, 20, 30].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setCalcYears(yr)}
                      className={`min-h-[40px] sm:min-h-0 px-3 sm:px-5 py-1.5 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${
                        calcYears === yr
                          ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.4)]"
                          : "bg-[#222] text-[#c9c1b7] hover:text-[#efe7dd] hover:bg-[#333]"
                      }`}
                    >
                      Nach {yr} Jahren
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-5 lg:mt-6 grid grid-cols-2 gap-2.5 sm:gap-6 md:gap-8 lg:gap-10 items-stretch">
              <div className="flex flex-col justify-between text-center p-3 sm:p-6 lg:px-6 lg:py-5 rounded-xl border border-red-900/35 bg-red-900/10 relative overflow-hidden hover:border-red-900/55 transition-colors">
                <div>
                  <h4 className="text-[13px] min-[390px]:text-[14.5px] sm:text-xl text-[#efe7dd]/90 font-medium mb-1 sm:mb-1.5 leading-snug">Girokonto / Sparbuch</h4>
                  <p className="text-[10.5px] sm:text-sm text-[#c9c1b7] mb-2.5 sm:mb-3.5 lg:mb-3 font-light leading-snug">Kaufkraft nach ~3 % Inflation p. a., vor Steuern</p>
                </div>
                <div>
                  <div className="text-[20px] min-[390px]:text-[24px] sm:text-4xl lg:text-[40px] leading-[1.1] font-bold tabular-nums text-red-400/90 mb-2.5 sm:mb-3.5 lg:mb-3 font-serif-elegant whitespace-nowrap">{kaufkraft.toLocaleString("de-DE")} €</div>
                  <div className="flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-0.5 sm:gap-2 text-red-300 bg-red-400/10 px-1.5 py-1.5 sm:px-4 sm:py-2 rounded-xl sm:rounded-full text-[9.5px] min-[390px]:text-[10.5px] sm:text-sm font-medium tabular-nums w-full sm:w-auto mx-auto">
                    <span className="inline-flex items-center gap-1 leading-tight whitespace-nowrap">
                      <TrendingDown className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                      <span>Realer Verlust:</span>
                    </span>
                    <span className="font-semibold sm:font-medium whitespace-nowrap leading-tight">
                      {(startkapital - kaufkraft).toLocaleString("de-DE")} €
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-between text-center p-3 sm:p-6 lg:px-6 lg:py-5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/5 relative overflow-hidden hover:border-[#e0937a]/60 hover:shadow-[0_0_30px_rgba(224,147,122,0.15)] transition-all duration-500">
                <div>
                  <h4 className="text-[13px] min-[390px]:text-[14.5px] sm:text-xl text-[#efe7dd] font-medium mb-1 sm:mb-1.5 leading-snug">Investiert / Depot</h4>
                  <p className="text-[10.5px] sm:text-sm text-[#c9c1b7] mb-2.5 sm:mb-3.5 lg:mb-3 font-light leading-snug">Kaufkraft bei ~8 % Rendite &amp; ~3 % Inflation p. a., vor Steuern</p>
                </div>
                <div>
                  <div className="text-[20px] min-[390px]:text-[24px] sm:text-4xl lg:text-[40px] leading-[1.1] font-bold tabular-nums text-[#e0937a] mb-2.5 sm:mb-3.5 lg:mb-3 font-serif-elegant drop-shadow-[0_0_10px_rgba(224,147,122,0.4)] whitespace-nowrap">{etfWertReal.toLocaleString("de-DE")} €</div>
                  <div className="flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-0.5 sm:gap-2 text-green-400 bg-green-400/10 px-1.5 py-1.5 sm:px-4 sm:py-2 rounded-xl sm:rounded-full text-[9.5px] min-[390px]:text-[10.5px] sm:text-sm font-medium tabular-nums w-full sm:w-auto mx-auto">
                    <span className="inline-flex items-center gap-1 leading-tight whitespace-nowrap">
                      <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                      <span>Realer Zuwachs:</span>
                    </span>
                    <span className="font-semibold sm:font-medium whitespace-nowrap leading-tight">
                      {(etfWertReal - startkapital).toLocaleString("de-DE")} €
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 sm:mt-5 text-center">
              <button
                type="button"
                onClick={handleOpenDashboard}
                className="inline text-xs sm:text-sm font-medium text-[#e9a892] hover:text-[#f3c1ae] transition-colors cursor-pointer bg-transparent border-0 leading-relaxed"
              >
                Das Ganze mit deinem echten Vermögen rechnen? Dashboard kostenlos starten&nbsp;→
              </button>
            </div>
            <p className="text-center text-[14px] sm:text-[15px] lg:text-[15.5px] leading-[1.55] font-serif-elegant text-[#d8d0c5] mt-4 sm:mt-5 max-w-3xl mx-auto">
              Das ist kein Glücksspiel, sondern reine Mathematik. Wer wartet, verliert jeden Tag Kaufkraft an die laufende Inflation. Je früher du startest, desto ruhiger arbeitet die Zeit für dich.
            </p>
            <p className="text-center text-[11px] text-[#c4bbb0] mt-2.5 font-light max-w-2xl mx-auto">
              Beide Werte inflationsbereinigt mit demselben Faktor (3 % Inflation p. a., vor Steuern): Girokonto = Startbetrag ÷ 1,03ⁿ; Depot = Startbetrag × (1,08 ÷ 1,03)ⁿ. Historische Durchschnittswerte sind keine Garantie für künftige Renditen.
            </p>
          </div>
        </div>
      </section>

      {/* QUOTE 3 */}
      <div id="quote-zuckerberg" className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-5 sm:py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-[16.5px] sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Das größte Risiko ist, gar kein Risiko einzugehen.“
          </p>
          <div className="mt-2.5 sm:mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              Mark Zuckerberg
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {/* FINANZ-RECHNER SEKTION */}
      <section
        id="rechner-hub"
        aria-labelledby="finanz-rechner-heading"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#1a1a1a] border-y border-[#e0937a]/15 py-11 lg:py-16 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.08)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-6 sm:mb-12">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              SELBST-CHECK
            </p>
            <h3
              id="finanz-rechner-heading"
              className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]"
            >
              6{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Finanz-Rechner
              </span>
            </h3>
            <p className="not-italic text-[14.5px] leading-[1.55] text-[#d8d0c5] font-light max-w-2xl mx-auto mt-2.5">
              Schnelle Einzel-Checks für zwischendurch – kostenlos und direkt im Browser.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5 lg:gap-6 max-w-5xl mx-auto">
            {[
              {
                num: "01",
                title: "Brutto-Netto",
                subtitle: "Was bleibt netto?",
                icon: Wallet,
                onClick: handleOpenBruttoNetto,
              },
              {
                num: "02",
                title: "Budget",
                subtitle: "Ausgaben & Sparquote",
                icon: PieChart,
                onClick: handleOpenBudgetRechner,
              },
              {
                num: "03",
                title: "Zinseszins",
                subtitle: "Vermögensaufbau",
                icon: LineChart,
                onClick: handleOpenEtfRechner,
              },
              {
                num: "04",
                title: "Freiheit",
                subtitle: "Entnahme & Zielalter",
                icon: Compass,
                onClick: handleOpenFreiheitsRechner,
              },
              {
                num: "05",
                title: "Vermögens-Check",
                subtitle: "Dein Vergleich",
                icon: BarChart,
                onClick: handleOpenWealthRank,
              },
              {
                num: "06",
                title: "Generationen",
                subtitle: "Langfristiger Hebel",
                icon: TrendingUp,
                onClick: handleOpenGenerationenRechner,
              },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.num}
                  type="button"
                  onClick={() => tool.onClick()}
                  className="relative overflow-hidden bg-[#111] border border-white/5 p-3.5 sm:p-7 rounded-2xl text-left flex flex-col justify-between min-h-[112px] sm:min-h-[160px] group transition-all duration-500 cursor-pointer hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 min-w-0"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2.5 sm:top-3 sm:right-4 font-serif-elegant text-[52px] sm:text-[84px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.1] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none select-none"
                  >
                    {tool.num}
                  </span>

                  <div className="relative z-10 w-9 h-9 sm:w-12 sm:h-12 bg-[#e0937a]/10 rounded-full flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(224,147,122,0.45)] transition-all duration-500">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a]" />
                  </div>

                  <div className="relative z-10 mt-3 sm:mt-5 min-w-0 w-full">
                    <span className="block font-serif-elegant text-[15px] sm:text-xl font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors leading-snug break-words">
                      {tool.title}
                    </span>
                    <span className="block text-[11px] sm:text-sm text-[#c9c1b7] font-light mt-1 leading-snug break-words">
                      {tool.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* BUDGETPLANER (direkt nach den 6 Rechnern) */}
      <section id="budgetplaner" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#111] py-11 md:py-20 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(224,147,122,0.08)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col lg:flex-row items-center gap-8 sm:gap-12 lg:gap-20">
          <div className="w-full lg:w-1/2">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">Für deinen Start</h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-4 sm:mb-5">
              Der einfache{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Budgetplaner
              </span>
            </h3>
            {/* Mobil/Tablet: Kompakte Vorschau direkt unter der Überschrift */}
            <div className="lg:hidden mb-5 flex justify-center">
              <div className="w-full max-w-[300px] sm:max-w-md bg-[#222] border border-[#e0937a]/40 rounded-lg shadow-[0_0_32px_rgba(224,147,122,0.2)] flex flex-col relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-6 bg-[#1d1917] flex items-center px-3 gap-1.5 border-b border-white/[0.07] z-20">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#e0937a]/45"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#efe7dd]/25"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#efe7dd]/15"></div>
                </div>
                <div className="w-full pt-6 relative overflow-hidden bg-[#111]">
                  <img
                    src="/Budgetplaner.png"
                    alt="Budgetplaner Vorschau"
                    className="w-full h-auto object-contain opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111] via-[#111]/35 to-transparent pointer-events-none"></div>
                  <div className="absolute bottom-0 left-0 w-full flex flex-col items-center justify-end z-10 text-center pb-3">
                    <h4 className="font-serif-elegant text-base mb-1 text-[#efe7dd] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Budgetplaner Vorlage</h4>
                    <p className="text-[9.5px] text-[#e0937a] uppercase tracking-widest font-bold bg-black/60 px-2.5 py-0.5 rounded-full backdrop-blur-sm border border-[#e0937a]/30">Kostenlos für dich</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="border-l-4 border-[#e0937a] pl-4 pr-4 sm:pl-6 sm:pr-6 py-3 sm:py-4 mb-5 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.3)]">
              <p className="not-italic text-[#efe7dd] font-light text-sm sm:text-base leading-relaxed">
                Ein guter Überblick ist die halbe Miete. Wenn du anfangen möchtest, deine Finanzen in den Griff zu bekommen, lade dir kostenlos meine Excel-Vorlage herunter. Simpel, alltagstauglich und ohne unnötigen Schnickschnack.
              </p>
            </div>
            <ul className="space-y-2.5 mb-5 sm:mb-6 text-sm sm:text-[15px] text-[#efe7dd]/95 font-light">
              {[
                "Einnahmen & Fixkosten sauber geordnet",
                "Automatische Berechnung deiner Sparquote",
                "Jahresüberblick direkt in Excel",
              ].map((b) => (
                <li key={b} className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#e0937a]/45 bg-[#e0937a]/10 text-[#e0937a]">
                    <Check className="h-3 w-3 stroke-[2.8]" />
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            {!isBudgetSuccess ? (
              <form onSubmit={handleBudgetSubmit} className="flex flex-col gap-3 sm:gap-3.5 w-full">
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <input
                    type="email"
                    name="email"
                    placeholder="Deine E-Mail-Adresse"
                    className="flex-1 min-h-[48px] bg-[#0f0e0d] border border-white/15 px-4 sm:px-5 py-3 rounded-lg text-[#efe7dd] placeholder:text-[#9c938a] focus:outline-none focus:border-[#e0937a]/70 focus:ring-1 focus:ring-[#e0937a]/35 transition-colors text-sm sm:text-base"
                    required
                  />
                  <button
                    type="submit"
                    disabled={!budgetConsent || isBudgetSubmitting}
                    className="w-full sm:w-fit min-h-[48px] font-bold px-6 sm:px-7 py-3 rounded-lg whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base bg-[#e0937a] text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:bg-[#e0937a]/25 disabled:border disabled:border-[#e0937a]/55 disabled:text-[#f3c1ae] disabled:shadow-none"
                  >
                    {isBudgetSubmitting ? (
                      <><Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Sendet…</>
                    ) : (
                      <><span>Budgetplaner kostenlos sichern</span><ArrowRight className="w-4 h-4 shrink-0" /></>
                    )}
                  </button>
                </div>
                <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group mt-1.5">
                  <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
                    <input
                      type="checkbox"
                      required
                      checked={budgetConsent}
                      onChange={(e) => setBudgetConsent(e.target.checked)}
                      className="peer appearance-none w-4 h-4 shrink-0 rounded-[4px] border border-[#e0937a]/60 bg-[#141312] checked:bg-[#e0937a] checked:border-[#e0937a] focus:outline-none focus:ring-1 focus:ring-[#e0937a]/50 cursor-pointer transition-colors"
                    />
                    <Check
                      className="pointer-events-none absolute w-3 h-3 text-[#11100f] opacity-0 peer-checked:opacity-100 transition-opacity"
                      strokeWidth={3}
                    />
                  </span>
                  <span className="not-italic text-[11px] sm:text-xs text-[#d0c8be] font-light leading-relaxed text-left">
                    Ich möchte die Excel-Vorlage per E-Mail erhalten und habe die{" "}
                    <a
                      href="#datenschutz"
                      className="text-[#e0937a] underline underline-offset-2 decoration-[#e0937a]/70 hover:text-[#f3c1ae] hover:decoration-[#f3c1ae] font-normal transition-colors"
                    >
                      Datenschutzerklärung
                    </a>{" "}
                    zur Kenntnis genommen.
                  </span>
                </label>
              </form>
            ) : (
              <div className="bg-[#e0937a]/10 border border-[#e0937a]/35 rounded-lg p-4 sm:p-6 flex items-center gap-3 sm:gap-4 shadow-[inset_0_0_15px_rgba(224,147,122,0.1)] w-full">
                <Check className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] flex-shrink-0" />
                <p className="text-[#efe7dd] text-sm sm:text-base leading-relaxed font-light">
                  Erfolgreich! Ich habe deine Anfrage erhalten und schicke dir den Planer in Kürze per E-Mail zu.
                </p>
              </div>
            )}
            <p className="text-[11px] text-[#cec6bc] mt-3.5 font-normal">100 % kostenlos. Kein Spam. Jederzeit abmeldbar.</p>
          </div>
          <div className="hidden lg:flex w-full lg:w-1/2 justify-center">
            <div className="w-full max-w-lg bg-[#222] border border-[#e0937a]/40 rounded-lg shadow-[0_0_40px_rgba(224,147,122,0.22)] flex flex-col relative overflow-hidden group hover:border-[#e0937a]/70 transition-all duration-500">
              <div className="absolute top-0 left-0 w-full h-6 sm:h-8 bg-[#1d1917] flex items-center px-3 sm:px-4 gap-1.5 sm:gap-2 border-b border-white/[0.07] z-20">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#e0937a]/45"></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#efe7dd]/25"></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#efe7dd]/15"></div>
              </div>
              <div className="w-full flex-1 pt-6 sm:pt-8 relative overflow-hidden bg-[#111]">
                <img
                  src="/Budgetplaner.png"
                  alt="Budgetplaner Vorschau"
                  className="w-full h-auto object-contain opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111] via-[#111]/35 to-transparent pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 w-full flex flex-col items-center justify-end z-10 text-center pb-4 sm:pb-6">
                  <h4 className="font-serif-elegant text-lg sm:text-xl mb-1.5 sm:mb-2 text-[#efe7dd] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Budgetplaner Vorlage</h4>
                  <p className="text-[10px] sm:text-xs text-[#e0937a] uppercase tracking-widest font-bold bg-black/60 px-3 py-1 rounded-full backdrop-blur-sm border border-[#e0937a]/30 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">Kostenlos für dich</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DAS 16-MODUL MENTORING */}
      <section
        id="mentoring"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#111] py-11 lg:py-14 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        {/* Top- & Bottom-Kupfer-Hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.08)_0%,transparent_70%)] pointer-events-none"></div>

        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Intensiv-Begleitung
            </p>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]">
              Das 16-Modul{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Mentoring
              </span>
            </h3>
            <div className="max-w-3xl mx-auto mt-3 mb-6 sm:mt-4 sm:mb-8 border-t-2 border-[#e0937a]/70 px-4 sm:px-6 py-3.5 sm:py-4 bg-gradient-to-b from-[#e0937a]/[0.10] to-transparent rounded-b-xl text-left md:text-center">
              <p className="not-italic text-[14px] sm:text-[14.5px] leading-[1.58] sm:leading-[1.6] text-[#d8d0c5] font-light">
                Du willst deinen Vermögensaufbau nicht allein zusammensuchen, sondern einmal sauber strukturieren? Im Mentoring gehen wir deine Finanzen Schritt für Schritt persönlich durch – von einer klaren Ordnung im Alltag über die Grundlagen bis zu deinem fertig eingerichteten Depot.
              </p>
            </div>
          </div>

          {(() => {
            const phases = [
              {
                num: "01",
                pillLabel: "Basis",
                title: "Das Fundament & Der Neustart",
                intro: "Wir ordnen deine aktuelle Ausgangslage und schaffen eine ruhige, belastbare Basis.",
                bullets: [
                  "Geldsystem & Inflation logisch verstehen",
                  "Ausgaben-Lecks erkennen & überflüssige Abos gemeinsam prüfen",
                  "Solide Basis für deinen Alltag aufbauen",
                ],
                result:
                  "Ein solider Notgroschen, ein sauber eingerichtetes Depot und monatlich mehr Spielraum zum Investieren – du verstehst die Regeln und bist klar startbereit.",
              },
              {
                num: "02",
                pillLabel: "ETFs",
                title: "Die Basics & Dein ETF-Sparplan",
                intro: "Wir setzen dein Kontensystem auf und richten deinen langfristigen Kern sauber ein.",
                bullets: [
                  "Logisches Kontensystem für Alltag, Rücklagen & Anlage",
                  "Monatliche Sparrate fest automatisieren",
                  "Zinseszins, Diversifikation & Indexfonds verständlich ohne Fachchinesisch",
                ],
                result:
                  "Dein erster großer Baustein steht. Dein ETF-Kern läuft automatisiert im Hintergrund, ohne monatlichen Aufwand.",
              },
              {
                num: "03",
                pillLabel: "Aktien",
                title: "Einzelaktien als Ergänzung",
                intro: "Auf Wunsch ergänzen wir deinen ETF-Kern gezielt um ausgewählte Qualitätsunternehmen.",
                bullets: [
                  "Strukturierter Filter für Qualitätsunternehmen",
                  "Handelszeiten & Spreads beim Ordern richtig beachten",
                  "Ruhiger Umgang mit Börsen-Nachrichten",
                ],
                result:
                  "Ein klarer Filter für widerstandsfähige Unternehmen mit echten Gewinnen – du kannst jedes Investment in 3 einfachen Sätzen selbst erklären.",
              },
              {
                num: "04",
                pillLabel: "Freiheit",
                title: "Absicherung & Deine Freiheit",
                intro: "Wir legen fest, wie du in schwachen Marktphasen ruhig bleibst und langfristig entnimmst.",
                bullets: [
                  "Sachliche Vorbereitung auf stärkere Rücksetzer",
                  "Feste Verhaltensregeln gegen Panikentscheidungen",
                  "Realistische Rechnung bis zur finanziellen Unabhängigkeit & Entnahme",
                ],
                result:
                  "Klare Verhaltensregeln für schwache Phasen und deine eigenen Zahlen für den langfristigen Weg – du triffst deine Entscheidungen selbstständig und begründet.",
              },
            ];

            const renderPhaseCard = (phase: (typeof phases)[number]) => (
              <div
                key={phase.num}
                className="relative overflow-hidden group flex flex-col justify-between h-full rounded-2xl border border-white/[0.07] bg-[#141312]/90 p-5 transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_40px_-20px_rgba(224,147,122,0.28)]"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-3.5 text-[58px] font-bold text-white/[0.025] group-hover:text-[#e0937a]/[0.07] transition-all duration-500 leading-none pointer-events-none select-none font-serif-elegant"
                >
                  {phase.num}
                </span>
                <div className="relative z-10 flex flex-col">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] tabular-nums">
                    Phase {phase.num}
                  </span>
                  <h4 className="font-serif-elegant font-normal text-[19px] leading-[1.25] text-[#efe7dd] mt-2 mb-2.5 pr-6">
                    {phase.title}
                  </h4>
                  <p className="not-italic text-[12.5px] leading-[1.55] text-[#d8d0c5] font-light mb-3">
                    {phase.intro}
                  </p>
                  <ul className="space-y-2 text-[12.5px] leading-[1.5] text-[#c9c1b7] font-light">
                    {phase.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0937a]/80" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative z-10 mt-5 pt-3.5 border-t border-white/[0.07]">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] mb-1.5 block">
                    Dein Ergebnis
                  </span>
                  <p className="not-italic text-[12.5px] leading-[1.55] text-[#efe7dd]/95 font-normal">
                    {phase.result}
                  </p>
                </div>
              </div>
            );

            return (
              <>
                {/* Mobile: Swipe-Karussell mit Peek + beschrifteten 2-Zeilen-Pills */}
                <div className="md:hidden text-left">
                  <MobilePillCarousel
                    ariaLabel="16-Modul Mentoring Phasen"
                    pills={phases.map((p) => ({ num: p.num, label: p.pillLabel }))}
                  >
                    {phases.map(renderPhaseCard)}
                  </MobilePillCarousel>
                </div>

                {/* Desktop/Tablet: 2×2 / 4-Spalten-Raster (1:1 unverändert) */}
                <div className="hidden md:grid max-w-7xl mx-auto md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 items-stretch text-left">
                  {phases.map(renderPhaseCard)}
                </div>
              </>
            );
          })()}

          {/* 100-Euro-Challenge als schlankes Quer-Banner */}
          <div className="max-w-7xl mx-auto mt-5 rounded-2xl border border-[#e0937a]/25 border-l-[3px] border-l-[#e0937a] bg-gradient-to-r from-[#e0937a]/[0.08] via-[#151210]/90 to-[#11100f]/80 p-4 sm:p-5 lg:px-7 lg:py-5 relative overflow-hidden text-left">
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3 sm:mb-3.5">
                <Target className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] shrink-0 drop-shadow-[0_0_8px_rgba(224,147,122,0.45)]" />
                <h4 className="font-serif-elegant font-normal text-lg sm:text-xl text-[#efe7dd]">
                  Das Yagibasan Extra: Die{" "}
                  <span className="whitespace-nowrap">100-Euro-Challenge</span>
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 lg:gap-8">
                <div>
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] block mb-1">
                    Was wir machen:
                  </span>
                  <p className="not-italic text-[13px] leading-[1.6] text-[#d8d0c5] font-light">
                    Wir fangen sofort in der ersten Woche an, echtes Geld für dich freizuschaufeln. Statt nur über die Börse zu reden, machen wir die 100-Euro-Challenge: Wir durchleuchten gemeinsam deine laufenden Fixkosten und alten Verträge im Live-Call.
                  </p>
                </div>
                <div className="md:border-l md:border-white/[0.07] md:pl-8">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] block mb-1">
                    Dein direkter Mehrwert:
                  </span>
                  <p className="not-italic text-[13px] leading-[1.6] text-[#d8d0c5] font-light">
                    Erfahrungsgemäß schlummern in vielen Haushalten ungenutzte Potenziale von 50 bis über 100 Euro im Monat, die sich ohne spürbaren Verzicht auf Lebensqualität einsparen lassen. So lässt sich oft schon früh ein Teil der Kosten im Alltag wieder ausgleichen.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 sm:mt-7 flex justify-center">
            <button
              type="button"
              onClick={handleOpenModal}
              className="group min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#e0937a]/60 bg-[#e0937a]/[0.04] text-[#efe7dd] font-semibold px-7 sm:px-9 py-3 sm:py-3.5 hover:border-[#e0937a] hover:bg-[#e0937a]/15 hover:text-[#f3c1ae] hover:-translate-y-0.5 transition-all duration-200 relative z-10 text-sm sm:text-base cursor-pointer whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </section>

      {/* PASST DAS ZU DIR? */}
      <section
        id="eignung"
        aria-labelledby="eignung-heading"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#0a0a0a] border-t border-white/[0.06] py-11 md:py-24 px-4 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        <div className="relative z-10 max-w-6xl mx-auto">
          {/* Asymmetrischer Editorial-Header */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 md:gap-10">
            <div>
              <p className="inline-flex items-center gap-3 text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-3">
                <span aria-hidden="true" className="h-px w-6 bg-[#e0937a]/70" />
                <span>Vorab ganz offen</span>
              </p>
              <h2
                id="eignung-heading"
                className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]"
              >
                Passt das{" "}
                <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                  zu dir?
                </span>
              </h2>
            </div>
            <p className="text-sm md:text-[15px] leading-relaxed text-[#cfc6ba] font-light max-w-lg md:text-right md:pb-1">
              Du musst weder reich sein noch Ahnung von der Börse haben.
              <br className="hidden lg:block" /> Damit wir beide direkt merken, ob es passt, hier ganz offen:
            </p>
          </div>

          {/* Zweigeteiltes architektonisches Hauptpanel */}
          <div className="relative mt-6 md:mt-14 rounded-3xl overflow-hidden border border-white/[0.08] bg-[#111111]/90 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]">
            {/* Signature Top-Edge Hairline */}
            <div
              aria-hidden="true"
              className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/55 to-transparent"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
              {/* Linke Spalte: Richtig */}
              <div className="relative bg-[#e0937a]/[0.038] shadow-[inset_0_1px_0_rgba(224,147,122,0.35)] p-5 sm:p-8 md:p-10 lg:p-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(224,147,122,0.14),transparent_60%)]"
                />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 border-b border-[#e0937a]/25 pb-3.5 sm:pb-5 mb-1 sm:mb-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#e0937a] shrink-0"
                    />
                    <h3 className="font-serif-elegant text-xl sm:text-2xl font-medium text-[#efe7dd] leading-snug">
                      Hier bist du richtig, wenn …
                    </h3>
                  </div>

                  <ul className="divide-y divide-white/[0.06]">
                    {[
                      "Du willst endlich verstehen, was mit deinem Geld passiert – statt dich blind auf jemand anderen zu verlassen.",
                      "Du verdienst dein eigenes Geld und merkst, dass Sparen auf dem Konto allein nicht reicht.",
                      "Du bist bereit, langfristig zu denken und dranzubleiben, auch wenn es an der Börse mal runtergeht.",
                      "Du willst ehrliche Antworten ohne Bank-Slang, ohne Verkaufsdruck und ohne leere Versprechen.",
                    ].map((item) => (
                      <li
                        key={item}
                        className="group flex items-start gap-3 sm:gap-4 py-3 sm:py-5 hover:bg-[#e0937a]/[0.08] hover:shadow-[inset_0_0_24px_rgba(224,147,122,0.10)] transition-all duration-300 ease-out md:-mx-3 md:px-3 md:rounded-xl"
                      >
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.08] flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300 ease-out group-hover:border-[#e0937a]/70 group-hover:shadow-[0_0_12px_rgba(224,147,122,0.28)]"
                        >
                          <Check className="w-3.5 h-3.5 text-[#e0937a]" strokeWidth={2.25} />
                        </span>
                        <span className="text-[14px] sm:text-[15px] leading-[1.58] sm:leading-[1.65] font-light text-[#efe7dd]/95">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Rechte Spalte: Falsch */}
              <div className="relative bg-[#0d0c0c]/70 p-5 sm:p-8 md:p-10 lg:p-12">
                <div className="flex items-center gap-3 border-b border-white/[0.08] pb-3.5 sm:pb-5 mb-1 sm:mb-2">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-white/25 shrink-0"
                  />
                  <h3 className="font-serif-elegant text-xl sm:text-2xl font-medium text-[#cfc6ba] leading-snug">
                    Hier bist du falsch, wenn …
                  </h3>
                </div>

                <ul className="divide-y divide-white/[0.05]">
                  {[
                    "Du suchst den schnellen Gewinn oder den nächsten Geheimtipp, der dein Geld über Nacht verdoppelt.",
                    "Du willst, dass jemand anderes dein Geld für dich anlegt – ich zeige dir, wie du es selbst machst.",
                    "Du erwartest ein fertiges Produkt oder einen Vertrag, den du nur unterschreiben musst.",
                    "Du willst eigentlich gar nichts ändern und suchst nur eine schnelle Abkürzung ohne eigenen Einsatz.",
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 sm:gap-4 py-3 sm:py-5"
                    >
                      <span
                        aria-hidden="true"
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 mt-0.5"
                      >
                        <Minus className="w-3.5 h-3.5 text-[#8f877d]" strokeWidth={2.25} />
                      </span>
                      <span className="text-[14px] sm:text-[15px] leading-[1.58] sm:leading-[1.65] font-light text-[#b8b0a6]">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Integrierte Abschluss-Leiste */}
            <div className="border-t border-white/[0.08] bg-[#0e0d0c]/90 px-5 py-4 sm:px-8 md:px-10 sm:py-6 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-4">
              <p className="text-sm sm:text-[15px] text-[#cfc6ba] font-light text-center sm:text-left leading-relaxed text-balance">
                Wenn du dich{" "}
                <span className="md:hidden">oben</span>
                <span className="hidden md:inline">links</span>{" "}
                wiederfindest, lass uns kurz sprechen.
              </p>
              <button
                type="button"
                onClick={handleOpenModal}
                className="group min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-7 py-3.5 rounded-lg shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 text-sm sm:text-base cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SO LÄUFT DAS MENTORING AB */}
      <section
        id="ablauf"
        aria-labelledby="ablauf-heading"
        className="scroll-mt-[60px] lg:scroll-mt-[80px] relative bg-[#0a0a0a] border-t border-white/[0.06] py-11 lg:py-12 px-4 sm:px-6 md:px-10 lg:px-12 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_45%_at_50%_15%,rgba(224,147,122,0.07),transparent_70%)]"
        />
        <div className="relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Der Ablauf
            </p>
            <h2
              id="ablauf-heading"
              className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]"
            >
              So läuft das{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Mentoring
              </span>{" "}
              ab
            </h2>
            <p className="not-italic text-sm md:text-[15px] leading-relaxed text-[#d8d0c5] font-light mt-2.5 max-w-4xl mx-auto">
              Vom kurzen Erstgespräch bis zu deinem fertigen Setup – klar strukturiert, persönlich und in deinem Tempo.
            </p>
          </div>

          <div className="mt-5 lg:mt-6">
            <div
              aria-hidden="true"
              className="hidden xl:grid xl:grid-cols-4 gap-4 max-w-7xl mx-auto mb-5 relative"
            >
              <div className="h-px bg-gradient-to-r from-[#e0937a]/15 via-[#e0937a]/55 to-[#e0937a]/15 absolute left-[12.5%] right-[12.5%] top-1/2 -translate-y-1/2" />
              {["01", "02", "03", "04"].map((stepNum) => (
                <div key={stepNum} className="flex justify-center">
                  <span className="relative z-10 tabular-nums text-[11px] font-semibold tracking-[0.12em] text-[#e9a892] bg-[#0e0c0b] border border-[#e0937a]/45 rounded-full px-3 py-1 shadow-[0_0_16px_rgba(224,147,122,0.22)]">
                    {stepNum}
                  </span>
                </div>
              ))}
            </div>

            {(() => {
              const steps = [
                {
                  num: "01",
                  pillLabel: "Gespräch",
                  meta: "ONLINE · 15–20 MIN.",
                  title: "Kostenloses Erstgespräch",
                  text: "Nach deiner Anfrage melde ich mich kurz zur Terminabsprache – dafür brauche ich nur 3–4 Angaben zu deiner Ausgangslage. Im Gespräch schauen wir uns in Ruhe an, wo du stehst, und klären ehrlich, ob die Zusammenarbeit für uns beide passt – ohne Verkaufsdruck und ohne etwas direkt entscheiden zu müssen.",
                  bullets: null as Array<{ label: string; desc: string }> | null,
                },
                {
                  num: "02",
                  pillLabel: "Fragen",
                  meta: "NACH ZUSAGE · 27 FRAGEN",
                  title: "Onboarding-Fragebogen",
                  text: "Erst wenn du dich bewusst für das Mentoring entscheidest, bekommst du meinen ausführlichen Fragebogen per Mail. Darin geht es in Ruhe um Einkommen, Ausgaben, Rücklagen, bisherige Erfahrungen und deine Ziele – damit wir in Woche 1 direkt an deinen echten Zahlen starten.",
                  bullets: null as Array<{ label: string; desc: string }> | null,
                },
                {
                  num: "03",
                  pillLabel: "Aufbau",
                  meta: "4 WOCHEN · 16 MODULE",
                  title: "Gemeinsamer Aufbau",
                  text: "",
                  bullets: [
                    { label: "Fundament:", desc: "Geldsystem, Inflation, Denkmuster & eigene Vermögensbilanz" },
                    { label: "Struktur & Steuern:", desc: "Kontensystem, ETFs, echte Kosten, Handelszeiten, Spreads & Steuern" },
                    { label: "Einzelaktien:", desc: "Geschäftsmodell, Cashflow & häufige Denkfehler an der Börse" },
                    { label: "Langfristig dranbleiben:", desc: "Rebalancing, ruhiges Handeln in Krisen & realistische Entnahme" },
                  ],
                },
                {
                  num: "04",
                  pillLabel: "Abschluss",
                  meta: "ÜBERGABE & ABSCHLUSS",
                  title: "Dashboard & Manifest",
                  text: "Am Ende bekommst du den Zugangscode für alle Bereiche deines Finanz-Dashboards sowie dein vollständiges Investment-Manifest (dein persönliches Regelblatt) als PDF – mit den sechs Grundsätzen und unserer gemeinsamen Unterschrift. Ab dann triffst du deine Entscheidungen selbstständig und aus eigenem Verständnis heraus.",
                  bullets: null as Array<{ label: string; desc: string }> | null,
                },
              ];

              const renderStepCard = (step: (typeof steps)[number]) => (
                <article
                  key={step.num}
                  className="group relative overflow-hidden flex flex-col h-full rounded-2xl border border-white/[0.07] bg-[#141312]/90 p-5 before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:bg-gradient-to-r before:from-transparent before:via-[#e0937a]/80 before:to-transparent before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100 hover:border-[#e0937a]/45 hover:bg-[#171514] hover:shadow-[0_18px_45px_-20px_rgba(224,147,122,0.32)] hover:-translate-y-0.5 transition-all duration-300 ease-out"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="tabular-nums text-[11px] font-semibold tracking-[0.12em] text-[#e9a892] border border-[#e0937a]/40 bg-[#e0937a]/[0.08] rounded-full w-8 h-8 flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="text-[9.5px] font-medium tracking-[0.15em] uppercase text-[#c9c1b7] text-right">
                      {step.meta}
                    </span>
                  </div>
                  <h3 className="font-serif-elegant font-normal text-[19px] leading-[1.25] text-[#efe7dd] mt-3 mb-2.5 group-hover:text-[#f3c1ae] transition-colors">
                    {step.title}
                  </h3>
                  <div
                    aria-hidden="true"
                    className="h-px w-full bg-gradient-to-r from-[#e0937a]/55 via-[#e0937a]/20 to-transparent mb-3.5"
                  />
                  {step.bullets ? (
                    <ul className="space-y-2.5 text-[12.5px] xl:text-[13px] leading-[1.52] font-light text-[#c9c1b7]">
                      {step.bullets.map((b) => (
                        <li key={b.label} className="flex items-start gap-2">
                          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0937a]/80" />
                          <span>
                            <strong className="font-semibold text-[#efe7dd]">{b.label}</strong> {b.desc}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="not-italic text-[12.5px] xl:text-[13px] leading-[1.58] font-light text-[#c9c1b7]">
                      {step.text}
                    </p>
                  )}
                </article>
              );

              return (
                <>
                  {/* Mobile: Swipe-Karussell mit Peek + beschrifteten 2-Zeilen-Pills */}
                  <div className="md:hidden text-left">
                    <MobilePillCarousel
                      ariaLabel="Mentoring Ablauf Schritte"
                      pills={steps.map((s) => ({ num: s.num, label: s.pillLabel }))}
                    >
                      {steps.map(renderStepCard)}
                    </MobilePillCarousel>
                  </div>

                  {/* Desktop/Tablet: 2×2 / 4-Spalten-Raster (1:1 unverändert) */}
                  <div className="hidden md:grid max-w-7xl mx-auto px-1 sm:px-0 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
                    {steps.map(renderStepCard)}
                  </div>
                </>
              );
            })()}

            <div className="max-w-7xl mx-auto mt-4 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-4 px-4 py-3.5 sm:px-6 rounded-2xl border border-white/[0.07] bg-[#141312]/70">
              <p className="not-italic text-sm text-[#d8d0c5] font-light text-center sm:text-left leading-relaxed">
                Du entscheidest nach dem Erstgespräch in Ruhe, ob wir zusammenarbeiten – kein Abo, keine Bindung danach.
              </p>
              <button
                type="button"
                onClick={handleOpenModal}
                className="group min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-2.5 shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* WÄHLE DEINEN WEG (2 klare Wege) */}
      <section id="pakete" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 md:py-16 lg:pt-6 lg:pb-8 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.07)_0%,transparent_68%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-6 sm:mb-10 lg:mb-6">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Ehrlich &amp; transparent
            </p>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-2 sm:mb-3 lg:mb-2">
              Wähle deinen{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Weg
              </span>
            </h3>
            <p className="not-italic text-[#d8d0c5] font-light text-sm sm:text-base max-w-xl mx-auto">
              Starte kostenfrei in deinem Tempo oder geh den Aufbau persönlich im Mentoring an.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-5xl mx-auto items-stretch">
            {/* Links – Kostenloser Start */}
            <div className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-5 sm:p-7 lg:p-6 flex flex-col hover:border-white/20 transition-all duration-300">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-400 mb-1.5 sm:mb-2">
                Einstieg
              </p>
              <h4 className="text-2xl sm:text-3xl font-serif-elegant font-bold text-[#efe7dd] mb-2.5 sm:mb-3">
                Kostenloser Start
              </h4>
              <div className="mb-4 pb-3.5 sm:mb-5 sm:pb-4 lg:mb-4 lg:pb-3.5 border-b border-white/10">
                <span className="text-3xl sm:text-4xl font-bold text-[#efe7dd] tabular-nums">0 €</span>
                <span className="ml-2 text-xs sm:text-sm text-gray-400 font-light">/ dauerhaft frei</span>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 lg:space-y-2.5 mb-5 sm:mb-7 lg:mb-5 flex-1 text-[13.5px] sm:text-sm text-[#d8d0c5] font-light">
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                  <span>Excel-Budgetplaner für deinen Haushaltsüberblick</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                  <span>Alle 6 Finanz-Rechner direkt im Browser</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                  <span>Direkter Start im Finanz-Dashboard (Depot, Kosten-Röntgen, Mieten vs. Eigenheim, Projektion &amp; Vorabpauschale)</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                  <span>Kostenloser Newsletter (jederzeit abmeldbar)</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={handleOpenDashboard}
                className="group w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#e0937a]/55 bg-transparent text-[#efe7dd] font-semibold px-6 py-3 hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e9a892] transition-all duration-200 text-sm sm:text-base whitespace-nowrap cursor-pointer"
              >
                <span>Dashboard kostenlos starten</span>
                <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            {/* Rechts – Mentoring (Hauptfokus) */}
            <div className="relative overflow-hidden bg-gradient-to-b from-[#1d1815] via-[#1a1a1a] to-[#151210] border border-[#e0937a]/45 rounded-2xl p-5 sm:p-7 lg:p-6 flex flex-col shadow-[0_18px_50px_-15px_rgba(224,147,122,0.28)] hover:border-[#e0937a]/70 hover:shadow-[0_22px_60px_-15px_rgba(224,147,122,0.4)] transition-all duration-500">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#e0937a]/[0.12] blur-3xl"
              />
              <div className="relative z-10 flex flex-col flex-1">
                <span className="inline-flex w-fit items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a] mb-2.5 sm:mb-3 whitespace-nowrap">
                  Persönliche Begleitung
                </span>
                <h4 className="text-2xl sm:text-3xl font-serif-elegant font-bold text-[#efe7dd] mb-2.5 sm:mb-3">
                  Mentoring
                </h4>
                <div className="mb-4 pb-3.5 sm:mb-5 sm:pb-4 lg:mb-4 lg:pb-3.5 border-b border-[#e0937a]/20">
                  <span className="text-2xl sm:text-3xl font-bold text-[#e0937a]">Auf Anfrage</span>
                  <span className="block sm:inline sm:ml-2 text-xs sm:text-sm text-[#d8d0c5] font-light mt-0.5 sm:mt-0">
                    – nach Erstgespräch
                  </span>
                </div>
                <ul className="space-y-2.5 sm:space-y-3 lg:space-y-2.5 mb-5 sm:mb-7 lg:mb-5 flex-1 text-[13.5px] sm:text-sm text-[#efe7dd]/90 font-light">
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>Alle 16 Mentoring-Module in deinem Tempo</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold text-[#efe7dd]">100-Euro-Challenge:</strong> Gemeinsamer Fixkosten- &amp; Abo-Check
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>
                      Voller Zugang zum <strong className="font-semibold text-[#efe7dd]">Finanz-Dashboard</strong> (inkl. persönlichem Zugangscode &amp; vollständigem 13-Bereiche-PDF-Dossier)
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>
                      Das vollständige <strong className="font-semibold text-[#efe7dd]">Investment-Manifest als PDF</strong> nach Abschluss
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>Schritt-für-Schritt-Einrichtung von Konten, Depot &amp; Sparplan</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                    <span>Direkter persönlicher Draht – kein Abo, kein Produktverkauf, keine Provisionen</span>
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={handleOpenModal}
                  className="group w-full min-h-[46px] inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-3 rounded-lg shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-300 text-sm sm:text-base cursor-pointer whitespace-nowrap"
                >
                  <span>Kostenloses Erstgespräch</span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* EMPFEHLUNGEN */}
      <section id="empfehlungen" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 md:py-20 px-5 sm:px-6 md:px-12 lg:px-24 border-t border-white/5 overflow-hidden bg-[#1a1a1a]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto text-center">
          <div>
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">Die Basics</h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-3">
              Meine{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Empfehlungen
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-[#c9c1b7] font-normal mb-6 md:mb-12">Unbezahlt · Keine Affiliate-Links · Aus eigener Nutzung (keine Produktempfehlung)</p>
          </div>
          {/* Mobile: 3 schlanke, kompakte Zeilen */}
          <div className="md:hidden divide-y divide-white/[0.08] border-y border-white/[0.08] text-left">
            <div className="py-3.5">
              <h4 className="text-[18px] font-serif-elegant font-normal text-[#efe7dd] mb-1">Trade Republic</h4>
              <p className="not-italic text-[12.5px] text-[#cec6bc] font-light leading-[1.52]">Sehr anfängerfreundlich und günstig. Unkompliziert, um deine ersten ETF-Sparpläne ganz automatisch laufen zu lassen.</p>
            </div>
            <div className="py-3.5">
              <h4 className="text-[18px] font-serif-elegant font-normal text-[#efe7dd] mb-1">Scalable Capital</h4>
              <p className="not-italic text-[12.5px] text-[#cec6bc] font-light leading-[1.52]">Eine starke Alternative mit einer großen Auswahl an ETFs und einer sehr aufgeräumten App.</p>
            </div>
            <div className="py-3.5">
              <h4 className="text-[18px] font-serif-elegant font-normal text-[#efe7dd] mb-1">ING</h4>
              <p className="not-italic text-[12.5px] text-[#cec6bc] font-light leading-[1.52]">Für mich eine bewährte Bank für das ganz normale Girokonto und um den wichtigen Notgroschen sicher aufzubewahren.</p>
            </div>
          </div>

          {/* Desktop/Tablet: 3-Spalten-Karten (1:1 unverändert) */}
          <div className="hidden md:grid md:grid-cols-3 gap-4 lg:gap-5 text-left">
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">Trade Republic</h4>
              <p className="not-italic text-xs sm:text-sm text-[#cec6bc] font-light leading-relaxed">Sehr anfängerfreundlich und günstig. Unkompliziert, um deine ersten ETF-Sparpläne ganz automatisch laufen zu lassen.</p>
            </a>
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">Scalable Capital</h4>
              <p className="not-italic text-xs sm:text-sm text-[#cec6bc] font-light leading-relaxed">Eine starke Alternative mit einer großen Auswahl an ETFs und einer sehr aufgeräumten App.</p>
            </a>
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">ING</h4>
              <p className="not-italic text-xs sm:text-sm text-[#cec6bc] font-light leading-relaxed">Für mich eine bewährte Bank für das ganz normale Girokonto und um den wichtigen Notgroschen sicher aufzubewahren.</p>
            </a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-11 md:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.05)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="text-center mb-6 md:mb-14">
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-3 sm:mb-4">
              Hast du noch{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Fragen?
              </span>
            </h3>
            <p className="not-italic text-[#d8d0c5] font-light text-sm sm:text-base text-balance">Bevor du dich entscheidest, findest du hier die wichtigsten Antworten rund um den Einstieg und das Mentoring.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-6 items-start">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className={`border rounded-lg transition-all duration-300 ${
                  index === faqs.length - 1 && faqs.length % 2 === 1
                    ? "md:col-span-2 md:max-w-[calc(50%-0.75rem)] md:mx-auto w-full"
                    : ""
                } ${openFaq === index ? "bg-gradient-to-r from-[#e0937a]/15 to-transparent border-[#e0937a]/50 shadow-[0_5px_20px_rgba(224,147,122,0.2)]" : "bg-[#1a1a1a] border-white/10 hover:border-[#e0937a]/30 hover:bg-[#e0937a]/5 hover:shadow-[0_5px_15px_rgba(224,147,122,0.1)]"}`}
              >
                <button onClick={() => toggleFaq(index)} className="w-full min-h-[48px] flex items-center justify-between px-3.5 py-3 sm:p-6 text-left focus:outline-none">
                  <span className="font-semibold text-sm sm:text-[15px] text-[#efe7dd] pr-4">{faq.question}</span>
                  <ChevronDown className={`w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0 transition-transform duration-300 ${openFaq === index ? "rotate-180" : ""}`} />
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${openFaq === index ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <p className="not-italic px-3.5 pb-3.5 pt-0 sm:p-6 sm:pt-0 text-[#c9c1b7] leading-relaxed font-light text-xs sm:text-sm">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RUHIGER ABSCHLUSS-CTA (direkt unter FAQ) */}
      <section id="abschluss-cta" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-10 sm:py-16 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#0e0c0b] border-t border-white/[0.06] overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(224,147,122,0.08),transparent_65%)]" />
        <div className="relative z-10 max-w-4xl mx-auto rounded-2xl border border-[#e0937a]/30 bg-gradient-to-b from-[#171311] to-[#12100f] px-5 py-7 sm:px-12 sm:py-12 text-center shadow-[0_20px_50px_-20px_rgba(0,0,0,0.75)]">
          <h3 className="font-serif-elegant font-normal text-3xl sm:text-4xl text-[#efe7dd] tracking-[-0.02em] leading-[1.15]">
            Noch eine Frage{" "}
            <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent pb-2 -mb-2 pr-1.5">offen?</span>
          </h3>
          <p className="mt-3 sm:mt-3.5 text-sm sm:text-base text-[#d8d0c5] font-light leading-relaxed max-w-xl mx-auto">
            Lass uns kurz unverbindlich sprechen und ehrlich schauen, ob ein gemeinsamer Aufbau für dich gerade Sinn ergibt.
          </p>
          <div className="mt-5 sm:mt-7 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={handleOpenModal}
              className="group w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#e0937a] px-7 py-3 text-sm sm:text-base font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
            <button
              type="button"
              onClick={handleOpenDashboard}
              className="group w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#e0937a]/55 bg-transparent px-7 py-3 text-sm sm:text-base font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e9a892] transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <span>Dashboard kostenlos starten</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
          <p className="mt-4 text-xs text-[#cec6bc] font-normal">
            Kein Verkaufsdruck · Online · Unverbindlich
          </p>
        </div>
      </section>

      {/* NEWSLETTER (vor Marc-Aurel-Zitat) */}
      <section id="newsletter" className="scroll-mt-[60px] lg:scroll-mt-[80px] relative py-10 sm:py-14 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden border-t border-[#e0937a]/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,rgba(224,147,122,0.06)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto bg-gradient-to-r from-[#e0937a] to-[#c07a63] p-[1.5px] rounded-xl shadow-[0_0_35px_rgba(224,147,122,0.22)] transition-shadow duration-500">
          <div className="bg-[#161413] p-5 sm:p-8 md:p-11 flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-8 rounded-[10.5px]">
            <div>
              <h3 className="text-2xl sm:text-3xl md:text-[32px] font-serif-elegant font-normal tracking-[-0.02em] leading-[1.15] text-[#efe7dd] mb-2 sm:mb-3 flex items-center gap-2.5 sm:gap-3">
                <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] shrink-0" />
                <span>
                  Mein{" "}
                  <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_16px_rgba(224,147,122,0.2)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                    Newsletter
                  </span>
                </span>
              </h3>
              <p className="text-[#d8d0c5] font-light text-sm sm:text-base max-w-xl leading-relaxed">
                Was mich an der Börse beschäftigt, ruhige Markt-Einordnungen und konkrete Denkanstöße für den Vermögensaufbau – kostenlos, ohne Hype und jederzeit abmeldbar.
              </p>
            </div>
            <div className="w-full md:w-auto md:min-w-[330px] flex flex-col gap-3 sm:gap-4 mt-2 md:mt-0">
              {!isNewsletterSuccess ? (
                <form onSubmit={handleNewsletterSubmit} className="flex flex-col gap-3 sm:gap-3.5 w-full max-w-sm mx-auto md:mx-0">
                  <input
                    type="email"
                    name="EMAIL"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Deine E-Mail-Adresse"
                    required
                    className="w-full min-h-[48px] bg-[#0f0e0d] border border-white/15 px-4 sm:px-5 py-3 rounded-lg text-[#efe7dd] placeholder:text-[#9c938a] focus:outline-none focus:border-[#e0937a]/70 focus:ring-1 focus:ring-[#e0937a]/35 transition-colors text-sm sm:text-base"
                  />
                  <button
                    type="submit"
                    disabled={!newsletterConsent || isNewsletterSubmitting}
                    className="w-full min-h-[48px] text-center font-bold px-6 sm:px-7 py-3 rounded-lg whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base bg-[#e0937a] text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:bg-[#e0937a]/25 disabled:border disabled:border-[#e0937a]/55 disabled:text-[#f3c1ae] disabled:shadow-none"
                  >
                    {isNewsletterSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Wird gesendet…
                      </>
                    ) : (
                      <>
                        <span>Newsletter abonnieren</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </>
                    )}
                  </button>
                  <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group">
                    <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        required
                        checked={newsletterConsent}
                        onChange={(e) => setNewsletterConsent(e.target.checked)}
                        className="peer appearance-none w-4 h-4 shrink-0 rounded-[4px] border border-[#e0937a]/60 bg-[#141312] checked:bg-[#e0937a] checked:border-[#e0937a] focus:outline-none focus:ring-1 focus:ring-[#e0937a]/50 cursor-pointer transition-colors"
                      />
                      <Check
                        className="pointer-events-none absolute w-3 h-3 text-[#11100f] opacity-0 peer-checked:opacity-100 transition-opacity"
                        strokeWidth={3}
                      />
                    </span>
                    <span className="not-italic text-[11px] sm:text-xs text-[#d0c8be] font-light leading-relaxed text-left">
                      Ich möchte den Newsletter per E-Mail erhalten und habe die{" "}
                      <a
                        href="#datenschutz"
                        className="text-[#e0937a] underline underline-offset-2 decoration-[#e0937a]/70 hover:text-[#f3c1ae] hover:decoration-[#f3c1ae] font-normal transition-colors"
                      >
                        Datenschutzerklärung
                      </a>{" "}
                      zur Kenntnis genommen.
                    </span>
                  </label>
                </form>
              ) : (
                <div className="bg-[#e0937a]/10 border border-[#e0937a]/35 rounded-lg p-4 sm:p-5 flex items-start gap-3 shadow-[inset_0_0_15px_rgba(224,147,122,0.1)] max-w-sm mx-auto md:mx-0">
                  <Check className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] flex-shrink-0 mt-0.5" />
                  <p className="text-[#efe7dd] text-sm sm:text-base leading-relaxed font-light text-left">
                    Fast geschafft – prüf kurz dein Postfach und bestätige deine Anmeldung über den Link.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* QUOTE 6 */}
      <div id="quote-marc-aurel" className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-5 sm:py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-[16.5px] sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-3xl mx-auto text-center">
            „Das Schicksal mischt die Karten, aber du spielst das Spiel.“
          </p>
          <div className="mt-2.5 sm:mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              Marc Aurel
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {}
      <SiteFooter
        onBeforeLegalNavigate={saveScrollBeforeLegal}
        onOpenCookieSettings={handleOpenCookieSettings}
        onOpenInstallApp={openInstallAppGuide}
      />

      {}
      {renderAuditModal()}

      {/* YAGIBASAN COOKIE-BANNER */}
      {renderCookieBanner()}
      <BruttoNettoRechnerModal
        isOpen={isBruttoNettoOpen}
        onClose={handleCloseBruttoNetto}
        onOpenAudit={handleBruttoNettoToAudit}
        onNavigateToBudget={handleBruttoNettoToBudgetPlaner}
        onTransferToBudgetRechner={handleBruttoNettoToBudgetRechner}
        onTransferToCompound={handleBruttoNettoToCompound}
      />
      <WealthRankTool
        isOpen={isWealthRankOpen}
        onClose={handleCloseWealthRank}
        onOpenAudit={handleWealthRankToAudit}
        onNavigateToBudget={handleWealthRankToBudget}
        onTransferToGenerationen={handleWealthRankToGenerationen}
        prefilledWealth={wealthPrefilledWealth}
        prefilledAge={wealthPrefilledAge}
        prefilledMonthlySavings={wealthPrefilledSavings}
        prefillVersion={wealthPrefillVersion}
      />
      <BudgetRechnerModal
        isOpen={isBudgetRechnerOpen}
        onClose={handleCloseBudgetRechner}
        onOpenAudit={handleBudgetRechnerToAudit}
        onNavigateToBudget={handleBudgetRechnerToBudget}
        onContinueToCompound={handleBudgetRechnerToCompound}
        prefilledNetIncome={budgetPrefilledNetIncome}
        prefillVersion={budgetPrefillVersion}
      />
      <EtfZinseszinsModal
        isOpen={isEtfRechnerOpen}
        onClose={handleCloseEtfRechner}
        onOpenAudit={handleEtfRechnerToAudit}
        onNavigateToBudget={handleEtfRechnerToBudget}
        prefilledMonthlySavings={etfPrefilledSavings}
        prefillVersion={etfPrefillVersion}
        prefillSourceLabel={etfPrefillSourceLabel}
        onTransferToFreiheit={handleEtfRechnerToFreiheit}
      />
      <FreiheitsRechnerModal
        isOpen={isFreiheitsRechnerOpen}
        onClose={handleCloseFreiheitsRechner}
        onOpenAudit={handleFreiheitsRechnerToAudit}
        onNavigateToBudget={handleFreiheitsRechnerToBudget}
        onTransferToWealthRank={handleFreiheitsRechnerToWealthRank}
        onTransferToGenerationen={handleFreiheitsRechnerToGenerationen}
        prefilledStartCapital={freiheitPrefilledStartCapital}
        prefilledMonthlySavings={freiheitPrefilledMonthlySavings}
        prefillVersion={freiheitPrefillVersion}
      />
      <GenerationenRechnerModal
        isOpen={isGenerationenRechnerOpen}
        onClose={handleCloseGenerationenRechner}
        onOpenAudit={handleGenerationenRechnerToAudit}
        onNavigateToBudget={handleGenerationenRechnerToBudget}
        prefilledStartCapital={genPrefilledStartCapital}
        prefilledMonthlySavings={genPrefilledMonthlySavings}
        prefillVersion={genPrefillVersion}
      />
      <Analytics />
      <InstallAppPrompt hasSidebar={false} />
    </div>
  );
}
