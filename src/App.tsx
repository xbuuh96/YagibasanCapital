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
}

function Impressum({ onOpenCookieSettings }: LegalPageProps) {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#1a1a1a] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#1a1a1a]">
      <style dangerouslySetInnerHTML={{ __html: LEGAL_FONT_STYLES }} />
      <nav className="sticky top-0 z-[100] flex items-center justify-between bg-[#1a1a1a]/[0.92] backdrop-blur-md border-b border-white/5 px-5 sm:px-6 md:px-12 lg:px-24 py-3 lg:h-[72px]">
        <a href="#" className="flex items-center hover:scale-105 transition-transform shrink-0" aria-label="Yagibasan Capital Startseite">
          <img
            src="/Icon_Verlauf_HighRes.png"
            alt="Yagibasan Capital"
            className="h-8 w-8 lg:h-9 lg:w-9 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(224,147,122,0.3)]"
          />
        </a>
        <a
          href="#"
          className="inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-sm border border-[#e0937a]/40 bg-[#141211]/80 text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/10 transition-all duration-300 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#e0937a]" />
          <span>Zurück zur Startseite</span>
        </a>
      </nav>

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

function Datenschutz({ onOpenCookieSettings }: LegalPageProps) {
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
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#1a1a1a] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#1a1a1a]">
      <style dangerouslySetInnerHTML={{ __html: LEGAL_FONT_STYLES }} />
      <nav className="sticky top-0 z-[100] flex items-center justify-between bg-[#1a1a1a]/[0.92] backdrop-blur-md border-b border-white/5 px-5 sm:px-6 md:px-12 lg:px-24 py-3 lg:h-[72px]">
        <a href="#" className="flex items-center hover:scale-105 transition-transform shrink-0" aria-label="Yagibasan Capital Startseite">
          <img
            src="/Icon_Verlauf_HighRes.png"
            alt="Yagibasan Capital"
            className="h-8 w-8 lg:h-9 lg:w-9 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(224,147,122,0.3)]"
          />
        </a>
        <a
          href="#"
          className="inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-sm border border-[#e0937a]/40 bg-[#141211]/80 text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/10 transition-all duration-300 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#e0937a]" />
          <span>Zurück zur Startseite</span>
        </a>
      </nav>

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

export default function App() {
  const [isScrolled, setIsScrolled] = useState(false);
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
  const [activeSection, setActiveSection] = useState<string>("");
  const menuRef = useRef<HTMLDivElement>(null);
  const desktopLeistungenRef = useRef<HTMLDivElement>(null);
  const desktopRechnerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const LEGAL_RETURN_SCROLL_KEY = "yc_legal_return_scroll_y";
  const savedScrollYRef = useRef<number | null>(null);
  const prevPathRef = useRef<string>(window.location.hash);
  const pendingRestoreScrollRef = useRef<number | null>(null);
  const returnToDashboardRef = useRef<boolean>(false);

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
  };

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    closeAllNavDropdowns();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#");
    }
  };

  const handleOpenDashboard = () => {
    closeAllNavDropdowns();
    document.body.style.overflow = "auto";
    returnToDashboardRef.current = false;
    window.location.hash = "#dashboard";
  };

  const menuItems = [
    { label: "Über mich", href: "#about" },
    { label: "Der Unterschied", href: "#vergleich" },
    { label: "Mein Depot-Einblick", href: "#depot" },
    { label: "Inflation vs. Investieren", href: "#rechner" },
    { label: "Die 16 Module", href: "#mentoring" },
    { label: "Passt das zu dir?", href: "#eignung" },
    { label: "Der Ablauf", href: "#ablauf" },
    { label: "Finanz-Dashboard", href: "#finanz-dashboard" },
    { label: "Pakete & Preise", href: "#pakete" },
    { label: "Newsletter", href: "#newsletter" },
    { label: "Budgetplaner", href: "#budgetplaner" },
    { label: "FAQ", href: "#faq" },
  ];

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
    const handleScroll = () => {
      setIsScrolled((prev) =>
        window.scrollY > 60 ? true : window.scrollY < 15 ? false : prev
      );
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const updateScrollProgress = () => {
      if (currentPath === "#impressum" || currentPath === "#datenschutz" || isDashboardHash(currentPath)) {
        setScrollProgress(0);
        return;
      }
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
      { id: "about", navHref: "#about" },
      { id: "mission", navHref: "#about" },
      { id: "werte-leiste", navHref: "#about" },
      { id: "vergleich", navHref: "#vergleich" },
      { id: "depot", navHref: "#depot" },
      { id: "rechner", navHref: "#rechner" },
      { id: "rechner-hub", navHref: "#rechner-hub" },
      { id: "mentoring", navHref: "#mentoring" },
      { id: "eignung", navHref: "#eignung" },
      { id: "ablauf", navHref: "#ablauf" },
      { id: "finanz-dashboard", navHref: "#finanz-dashboard" },
      { id: "pakete", navHref: "#pakete" },
      { id: "newsletter", navHref: "#newsletter" },
      { id: "budgetplaner", navHref: "#budgetplaner" },
      { id: "faq", navHref: "#faq" },
    ];

    let rafId: number | null = null;

    const updateActiveSection = () => {
      rafId = null;
      if (
        currentPath === "#impressum" ||
        currentPath === "#datenschutz" ||
        isDashboardHash(currentPath)
      ) {
        return;
      }

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll > 0 && window.scrollY >= maxScroll - 40) {
        setActiveSection("#faq");
        return;
      }

      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const triggerY = Math.max(120, Math.min(160, Math.round(navHeight + 56)));
      let currentActive = "";

      for (const zone of scrollSpyZones) {
        const el = document.getElementById(zone.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY && rect.bottom > triggerY) {
          currentActive = zone.navHref;
          break;
        }
      }

      if (!currentActive) {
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
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) {
      setIsMobileRechnerOpen(false);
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
      }

      prevPathRef.current = nextHash;
      setCurrentPath(nextHash);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Dashboard-Ansicht immer sofort bei top: 0 öffnen & beim Zurück-Klick sofort zur #finanz-dashboard-Sektion springen
  useLayoutEffect(() => {
    if (isDashboardHash(currentPath)) {
      instantScrollTo(0);
      return;
    }
    if (currentPath === "#impressum" || currentPath === "#datenschutz") return;
    if (returnToDashboardRef.current) {
      returnToDashboardRef.current = false;
      const el = document.getElementById("finanz-dashboard");
      if (el) {
        const navHeight =
          window.innerWidth >= 1024
            ? 72
            : navRef.current
              ? navRef.current.getBoundingClientRect().height
              : 64;
        const targetY = Math.max(
          0,
          Math.round(el.getBoundingClientRect().top + window.scrollY - navHeight)
        );
        instantScrollTo(targetY);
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
  }, []);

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

  const handleMenuAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    closeAllNavDropdowns();
    setActiveSection(href);
    const targetId = href.replace(/^#/, "");
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    const navHeight =
      window.innerWidth >= 1024
        ? 72
        : navRef.current
          ? navRef.current.getBoundingClientRect().height
          : 0;
    const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;

    window.scrollTo({
      top: Math.max(0, Math.round(targetTop)),
      behavior: "smooth",
    });

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", href);
    }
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    document.body.style.overflow = "auto";
    setTimeout(() => {
      const targetEl = document.getElementById("budgetplaner");
      if (!targetEl) return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navHeight + 1;
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: "smooth" });
    }, 50);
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
    return { pct: 100, label: "Gesamtvermögen", color: "#efe7dd" };
  };
  const centerData = getCenterText();
  const circumference = 2 * Math.PI * 40;
  const kryptoOffset = 0;
  const aktienOffset = -((depotWerte.krypto / 100) * circumference);
  const etfOffset = -(((depotWerte.krypto + depotWerte.aktien) / 100) * circumference);

  const inflationRate = 0.03;
  const etfRate = 0.08;
  const kaufkraft = Math.round(startkapital * Math.pow(1 - inflationRate, calcYears));
  const etfWert = Math.round(startkapital * Math.pow(1 + etfRate, calcYears));

  const faqs = [
    { question: "Brauche ich finanzielles Vorwissen?", answer: "Absolut nicht! Jeder fängt mal an. Wir bauen dein Wissen von Grund auf gemeinsam auf. Du lernst Schritt für Schritt, wie du dein Geld planst und anfängst zu investieren." },
    { question: "Ist das hier Anlageberatung?", answer: "Nein. Ich biete keine Anlageberatung an. Ich teile hier meinen eigenen, echten Weg, meine Erfahrungen und meine Strategien mit dir – völlig transparent, damit du daraus lernen kannst." },
    { question: "Gibt es ein Abo oder eine Community?", answer: "Aktuell liegt der Fokus auf dem kostenlosen Einstieg (Rechner, Budgetplaner, Newsletter) und dem persönlichen 1:1 Mentoring. Eine bezahlte Community ist perspektivisch geplant." },
    { question: "Wie viel Startkapital brauche ich?", answer: "Vermögensaufbau funktioniert auch mit kleinen Beträgen. Du kannst bereits ab 25€ oder 50€ im Monat einen Sparplan einrichten. Wichtig ist nur, dass du anfängst." },
    { question: "Für wen ist das 1:1 Mentoring gedacht?", answer: "Für alle, die keine Zeit für Trial-and-Error haben. Wenn du eine Abkürzung suchst, um dein Fundament fehlerfrei aufzustellen und eine maßgeschneiderte Strategie für deinen Alltag brauchst." },
    { question: "Welche Märkte und Assets handelst du?", answer: "Mein Kernfundament (Core) besteht aus weltweiten ETFs. Dazu kommen als Satelliten ausgewählte Einzelaktien (Fokus auf starke Cashflows & Dividenden) sowie ein kleiner Teil Bitcoin/Krypto." },
    { question: "Wie läuft das Erstgespräch ab?", answer: "Völlig entspannt und kostenlos. Wir lernen uns kurz kennen, schauen wo du aktuell stehst und prüfen, ob mein Mentoring für deine aktuelle Situation überhaupt Sinn macht." }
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

  if (currentPath === "#impressum") {
    return (
      <>
        <Impressum onOpenCookieSettings={handleOpenCookieSettings} />
        {renderCookieBanner()}
      </>
    );
  }
  if (currentPath === "#datenschutz") {
    return (
      <>
        <Datenschutz onOpenCookieSettings={handleOpenCookieSettings} />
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
          onBack={() => {
            returnToDashboardRef.current = true;
            window.location.hash = "";
          }}
          onOpenAudit={() => {
            setPreviousCalculator(null);
            setIsModalOpen(true);
            document.body.style.overflow = "hidden";
          }}
        />
        <div className="wb-no-print hidden lg:block">
          <SiteFooter onOpenCookieSettings={handleOpenCookieSettings} />
        </div>
        {isModalOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseModal();
            }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/90 sm:bg-black/80 backdrop-blur-md overflow-y-auto"
          >
            <div className="relative w-full h-full sm:h-auto sm:max-w-4xl bg-[#111] sm:border border-[#e0937a]/30 sm:rounded-2xl shadow-[0_0_50px_rgba(224,147,122,0.15)] my-auto flex flex-col sm:max-h-[90vh]">
              <button
                onClick={handleCloseModal}
                aria-label="Mentoring-Audit schließen"
                className="absolute top-4 sm:top-6 right-4 sm:right-6 text-gray-400 hover:text-[#e0937a] hover:rotate-90 transition-all z-20 bg-black/50 sm:bg-transparent p-2 sm:p-0 rounded-full sm:rounded-none cursor-pointer"
              >
                <X className="w-6 h-6 sm:w-8 sm:h-8" />
              </button>
              <div className="p-5 sm:p-8 md:p-12 overflow-y-auto custom-scrollbar h-full">
                {!isSuccess ? (
                  <form onSubmit={handleSubmit} className="space-y-6 pb-8 sm:pb-0">
                    <div className="text-center border-b border-white/10 pb-6 pt-4 sm:pt-0">
                      <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-20 h-20 sm:w-28 sm:h-28 mx-auto object-contain mb-4 drop-shadow-[0_0_15px_rgba(224,147,122,0.3)]" />
                      <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Mentoring-Audit</h2>
                      <h3 className="text-2xl sm:text-3xl font-bold font-serif-elegant text-[#efe7dd] mb-2">Der Status Quo</h3>
                      <p className="text-gray-400 font-light text-xs sm:text-sm max-w-xl mx-auto leading-relaxed">
                        Finanzielle Autonomie beginnt mit radikaler Ehrlichkeit. Teile hier kurz deine Ausgangslage für unser kostenloses Erstgespräch.
                      </p>
                    </div>
                    <div className="space-y-4 bg-[#1a1a1a] p-5 sm:p-7 rounded-xl border border-white/5">
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5">1. Alter &amp; aktuelle berufliche Situation</label>
                        <input type="text" name="1_alter_beruf" placeholder="z. B. 30, Industriemechaniker / Angestellter" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 text-sm text-[#efe7dd] focus:outline-none focus:border-[#e0937a]" />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5">2. Dein aktuelles Ziel &amp; offene Fragen</label>
                        <textarea name="dashboard_anfrage_ziel" rows={3} placeholder="Was möchtest du als Nächstes strukturiert umsetzen?" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 text-sm text-[#efe7dd] focus:outline-none focus:border-[#e0937a]" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5">Vor- &amp; Nachname</label>
                          <input type="text" name="vor_nachname" placeholder="Max Mustermann" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 text-sm text-[#efe7dd] focus:outline-none focus:border-[#e0937a]" />
                        </div>
                        <div>
                          <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5">E-Mail-Adresse</label>
                          <input type="email" name="email" placeholder="max@beispiel.de" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 text-sm text-[#efe7dd] focus:outline-none focus:border-[#e0937a]" />
                        </div>
                      </div>
                      <label className="flex items-start gap-2.5 text-xs text-gray-400 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={auditConsent}
                          onChange={(e) => setAuditConsent(e.target.checked)}
                          required
                          className="mt-0.5 h-4 w-4 accent-[#e0937a]"
                        />
                        <span>
                          Ich stimme der Verarbeitung meiner Angaben gemäß der{" "}
                          <a href="#datenschutz" onClick={handleCloseModalCompletely} className="text-[#e0937a] hover:underline">
                            Datenschutzerklärung
                          </a>{" "}
                          zu.
                        </span>
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting || !auditConsent}
                      className="w-full min-h-[48px] bg-[#e0937a] text-[#1a1a1a] font-bold rounded-sm hover:bg-[#efe7dd] transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? "Wird gesendet …" : "Mentoring-Audit anfragen"}
                    </button>
                  </form>
                ) : (
                  <div className="text-center py-16 flex flex-col items-center">
                    <div className="w-20 h-20 bg-[#e0937a]/20 rounded-full flex items-center justify-center mb-6">
                      <Check className="w-10 h-10 text-[#e0937a]" />
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-bold font-serif-elegant text-[#efe7dd] mb-3">
                      Audit erfolgreich übermittelt.
                    </h3>
                    <p className="text-gray-400 font-light text-sm max-w-md mx-auto leading-relaxed">
                      Ich habe deine Daten erhalten und melde mich in Kürze bei dir.
                    </p>
                    <button
                      onClick={handleCloseModal}
                      className="mt-8 bg-[#e0937a] text-[#1a1a1a] font-bold px-8 py-3.5 rounded-sm hover:bg-[#efe7dd] transition-all cursor-pointer"
                    >
                      Schließen
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {renderCookieBanner()}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#1a1a1a] flex flex-col">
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

        html { scroll-behavior: smooth; }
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
        className={`fixed top-0 left-0 right-0 z-[100] transition-[height,padding,background-color,box-shadow] duration-300 ease-out ${
          isScrolled
            ? "bg-[#1a1a1a]/[0.92] backdrop-blur-md shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]"
            : "bg-[#1a1a1a] border-b border-white/[0.04]"
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent transition-opacity duration-300 ${
            isScrolled ? "opacity-100" : "opacity-0"
          }`}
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
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-4 bg-[#1a1a1a]/[0.96] backdrop-blur-md border border-white/[0.08] rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] min-w-[270px] z-[120]"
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
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleOpenDashboard}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13px] font-medium text-[#e9a892] hover:bg-[#e0937a]/[0.12] hover:text-[#f3c1ae] transition-colors duration-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                        <span>Dashboard öffnen</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <a
              href="#finanz-dashboard"
              onClick={(e) => handleMenuAnchorClick(e, "#finanz-dashboard")}
              className={`relative py-1 text-[12px] xl:text-[13px] tracking-[0.03em] xl:tracking-[0.06em] transition-colors duration-200 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-[#f3c1ae] after:via-[#e0937a] after:to-[#c97a63] after:origin-left after:transition-transform after:duration-300 after:ease-out ${
                activeSection === "#finanz-dashboard"
                  ? "text-[#e9a892] after:scale-x-100"
                  : "text-[#d6cec3] hover:text-[#e9a892] after:scale-x-0 hover:after:scale-x-100"
              }`}
            >
              Dashboard
            </a>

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
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-4 bg-[#1a1a1a]/[0.96] backdrop-blur-md border border-white/[0.08] rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] min-w-[260px] z-[120]"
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

          {/* Rechts: Scharfer, architektonischer Kupfer-CTA */}
          <button
            type="button"
            onClick={handleOpenModal}
            className={`rounded-[2px] bg-[#e0937a] hover:bg-[#e9a892] text-[#141211] font-semibold tracking-[0.04em] whitespace-nowrap transition-all duration-300 cursor-pointer shrink-0 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(224,147,122,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a] ${
              isScrolled
                ? "px-3.5 xl:px-6 py-2 xl:py-2.5 text-[11.5px] xl:text-[12.5px]"
                : "px-4 xl:px-7 py-3 xl:py-3.5 text-[12px] xl:text-[13px]"
            }`}
          >
            Kostenloses Erstgespräch
          </button>
        </div>

        {/* MOBILE / TABLET NAVBAR (< lg: / bis 1023px) */}
        <div
          className={`flex lg:hidden items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 md:px-10 transition-[height,padding,background-color,box-shadow] duration-300 ease-out ${
            isScrolled ? "py-2" : "py-3 sm:py-4"
          }`}
        >
          {/* Links: Nur Icon auf Mobile/Tablet (< lg:) */}
          <a
            href="#"
            onClick={handleLogoClick}
            className="flex shrink-0 items-center gap-2.5 hover:opacity-95 transition-opacity"
          >
            <img
              src="/Icon_Verlauf_HighRes.png"
              alt="Yagibasan Capital"
              className={`object-contain shrink-0 transition-all duration-300 drop-shadow-[0_0_16px_rgba(224,147,122,0.38)] ${
                isScrolled
                  ? "h-8 w-8"
                  : "h-9 w-9 sm:h-10 sm:w-10"
              }`}
            />
          </a>

          {/* Rechts: Erstgespräch-CTA + Menü-Button */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#"
              onClick={handleOpenModal}
              className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap font-semibold tracking-[0.02em] text-[#141211] bg-[#e0937a] rounded-[2px] hover:bg-[#e9a892] hover:shadow-[0_0_20px_rgba(224,147,122,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a] transition-[padding,background-color,box-shadow] duration-300 text-center leading-tight px-3.5 py-2.5 text-[12px] sm:px-5 sm:text-[13px]"
            >
              Kostenloses Erstgespräch
            </a>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                aria-haspopup="true"
                aria-label="Navigationsmenü öffnen"
                className={`inline-flex min-h-[40px] items-center gap-1.5 sm:gap-2 whitespace-nowrap font-semibold rounded-[2px] border transition-[padding,background-color,box-shadow] duration-300 cursor-pointer px-3 py-2.5 text-[12px] sm:px-3.5 sm:text-[13px] ${
                  isMenuOpen
                    ? "border-[#e0937a] text-[#e9a892] bg-[#e0937a]/10"
                    : "border-[#e0937a]/40 text-[#efe7dd] bg-[#141211]/70 hover:border-[#e0937a] hover:text-[#e9a892] hover:bg-[#e0937a]/10"
                }`}
              >
                {isMenuOpen ? (
                  <X className="w-4 h-4 shrink-0 text-[#e0937a]" />
                ) : (
                  <Menu className="w-4 h-4 shrink-0 text-[#e0937a]" />
                )}
                <span>Menü</span>
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2.5 w-64 bg-[#1a1a1a]/[0.96] backdrop-blur-md border border-white/[0.08] rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.7)] z-[120]"
                >
                  <div
                    aria-hidden="true"
                    className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/55 to-transparent"
                  />
                  <div className="max-h-[80vh] overflow-y-auto py-2">
                    <div className="border-b border-white/[0.08] pb-1 mb-1">
                      <button
                        type="button"
                        aria-expanded={isMobileRechnerOpen}
                        onClick={() => setIsMobileRechnerOpen((prev) => !prev)}
                        className={`w-full flex items-center justify-between px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#e0937a] border-l-2 hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition-colors duration-200 cursor-pointer ${
                          activeSection === "#rechner-hub"
                            ? "border-[#e0937a] bg-[#e0937a]/20"
                            : "border-transparent bg-[#e0937a]/10"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Calculator className="w-3.5 h-3.5 text-[#e0937a]" />
                          <span>Rechner</span>
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#e0937a] transition-transform duration-200 ${
                            isMobileRechnerOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isMobileRechnerOpen && (
                        <div className="bg-[#121110]/95 border-t border-white/[0.08] py-1">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenBruttoNetto}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Wallet className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Brutto-Netto-Rechner</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenBudgetRechner}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <PieChart className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Budget-Rechner</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenEtfRechner}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <LineChart className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Zinseszins-Rechner</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenFreiheitsRechner}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Compass className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Freiheits-Rechner</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenWealthRank}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <BarChart className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Vermögens-Check</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenGenerationenRechner}
                            className="w-full flex items-center justify-between pl-6 pr-3.5 py-2 text-xs sm:text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <TrendingUp className="w-3.5 h-3.5 shrink-0 text-[#e0937a]" />
                              <span className="truncate">Generationen-Rechner</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                          </button>
                        </div>
                      )}
                    </div>
                    {menuItems.map((item) => {
                      const isActive = activeSection === item.href;
                      return (
                        <a
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          onClick={(e) => handleMenuAnchorClick(e, item.href)}
                          className={`flex items-center justify-between px-4 py-2.5 text-xs sm:text-sm transition-colors duration-200 ${
                            isActive
                              ? "text-[#e9a892] bg-[#e0937a]/10 border-l-2 border-[#e0937a] font-semibold"
                              : "text-[#efe7dd] border-l-2 border-transparent hover:text-[#e9a892] hover:bg-[#e0937a]/10 font-medium"
                          }`}
                        >
                          <span>{item.label}</span>
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-colors duration-200 ${
                              isActive ? "text-[#e9a892]" : "text-gray-500"
                            }`}
                          />
                        </a>
                      );
                    })}
                    <div className="mt-1.5 border-t border-white/[0.08] pt-2 px-2.5 pb-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleOpenDashboard}
                        className="w-full flex items-center justify-between rounded-[2px] border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#e9a892] hover:bg-[#e0937a] hover:text-[#141211] transition-all duration-200 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                          <span>Dashboard öffnen</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* HERO SECTION (fester Offset für fixed Navbar) */}
      <div className="pt-[76px] lg:pt-28">
      <section className="relative px-5 sm:px-6 pt-4 pb-10 sm:pt-6 sm:pb-12 lg:pt-2 lg:pb-3 overflow-hidden md:px-12 lg:px-24">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] sm:w-[700px] h-[400px] sm:h-[700px] bg-[#e0937a] rounded-full blur-[150px] sm:blur-[250px] opacity-10 pointer-events-none"></div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-8 sm:gap-10 lg:gap-12 xl:gap-16">
          <div className="w-full md:w-[56%] flex flex-col items-start text-left">
            <div className="flex flex-col items-center mx-auto md:mx-0 mb-3.5 sm:mb-5 lg:mb-[22px] mt-1 lg:mt-0">
              <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="lg:hidden w-32 sm:w-52 md:w-60 h-auto mb-2 sm:mb-4 object-contain drop-shadow-[0_10px_20px_rgba(224,147,122,0.15)]" />
              <p className="text-[#e0937a] text-[10px] sm:text-xs md:text-sm font-bold tracking-[0.3em] sm:tracking-[0.4em] uppercase drop-shadow-[0_0_8px_rgba(224,147,122,0.4)] text-center lg:text-left">
                Werte für Generationen
              </p>
            </div>
            
            <h1 className="mb-3.5 sm:mb-5 lg:mb-3">
              <span className="sr-only">Yagibasan Capital – Finanzielle Bildung &amp; 1:1 Mentoring: </span>
              <span
                className="block font-serif-elegant font-normal text-[#efe7dd] text-[27px] sm:text-4xl md:text-[42px] xl:text-[52px] tracking-[-0.02em] leading-[1.12] text-balance"
                style={{ lineHeight: 1.12 }}
              >
                Über Geld spricht man nicht?
              </span>
              <span
                className="inline-block italic font-serif-elegant font-normal text-4xl sm:text-5xl md:text-[48px] xl:text-[58px] bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22] mt-2.5 lg:mt-3 lg:whitespace-nowrap"
                style={{ lineHeight: 1.22 }}
              >
                Über Geld spricht man!
              </span>
            </h1>
            
            <div className="border-l-[2px] border-[#e0937a]/65 pl-5 sm:pl-6 py-2 sm:py-3 lg:py-2 mb-3.5 sm:mb-5 lg:mb-3 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.22)]">
              <p className="text-xl sm:text-2xl xl:text-[26px] font-medium text-[#efe7dd] tracking-[-0.01em]">Schön, dass du hier bist.</p>
              <p className="text-base sm:text-lg xl:text-xl font-medium text-[#e0937a] mt-1">Willkommen bei Yagibasan Capital.</p>
            </div>
            
            <p className="not-italic text-sm sm:text-base xl:text-[16.5px] text-[#cfc6ba] mb-4 sm:mb-6 lg:mb-4 leading-[1.68] max-w-xl font-light">
              Jeder fängt mal an – ganz egal, ob du neu in der Finanzwelt bist oder dein Depot bereits läuft, hier bist du genau richtig. Bei Yagibasan Capital begleite ich dich Schritt für Schritt dabei, deine Finanzen zu strukturieren und langfristig in ETFs und Qualitätsaktien zu investieren.<br /><br />
              Probier direkt den kostenlosen Budgetplaner aus oder vereinbare ein unverbindliches Erstgespräch, damit wir gemeinsam deine nächsten Schritte besprechen.
            </p>
            
            <div className="flex flex-col w-full sm:flex-row gap-3.5 sm:gap-4">
              <a href="#" onClick={handleOpenModal} className="group flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-3.5 sm:px-7 sm:py-3.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_0_24px_rgba(224,147,122,0.3)] transition-all duration-300 whitespace-nowrap">
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>
              <a href="#budgetplaner" onClick={(e) => handleMenuAnchorClick(e, "#budgetplaner")} className="flex items-center justify-center gap-2 border-2 border-[#e0937a] text-[#e0937a] font-bold px-6 py-3.5 sm:px-7 sm:py-3.5 rounded-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(224,147,122,0.4)] transition-all duration-300 whitespace-nowrap">Kostenloser Budgetplaner</a>
            </div>
          </div>
          
          <div className="w-full md:w-[44%] relative flex justify-center md:justify-end mt-8 md:mt-0">
            <div className="relative w-full max-w-[260px] sm:max-w-md lg:max-h-[70vh] lg:w-auto aspect-[3/4]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 rounded-t-full bg-[radial-gradient(ellipse_at_center,rgba(224,147,122,0.14),transparent_68%)] blur-2xl"
              />
              <div className="relative w-full h-full rounded-t-[10rem] ring-1 ring-[#e0937a]/25 hover:ring-[#e0937a]/45 overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] hover:shadow-[0_24px_65px_-16px_rgba(224,147,122,0.28)] flex flex-col items-center justify-center bg-[#1a1a1a] group transition-all duration-500 cursor-pointer">
                <img src="/IMG-20260516-WA0035.jpg" alt="Burak Yagibasan" className="w-full h-full object-cover brightness-[0.94] contrast-[1.03] saturate-[0.97] group-hover:scale-105 transition-transform duration-700" />
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>

      {/* QUOTE 1 */}
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Wer heute im Schatten sitzt, hat vor langer Zeit einen Baum gepflanzt.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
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

      {/* ABOUT ME */}
      <section
        id="about"
        aria-labelledby="about-heading"
        className="scroll-mt-[72px] relative bg-[#111] py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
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

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-4">
              Der Gründer
            </p>
            <h2
              id="about-heading"
              className="font-serif-elegant text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#efe7dd] tracking-[-0.02em] leading-[1.12]"
            >
              Mein Name ist Burak.
            </h2>
            <p className="mt-5 lg:mt-6">
              <span className="inline-block italic font-serif-elegant text-2xl sm:text-[26px] pb-2.5 -mb-2.5 pr-2 leading-[1.22] bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)]">
                Ich bin der Gründer von Yagibasan Capital.
              </span>
            </p>

            {/* Hervorgehobene Zitat-Karte im Yagibasan-Look */}
            <blockquote className="mt-9 lg:mt-10 relative rounded-r-2xl rounded-l-[2px] border border-white/[0.07] border-l-[3px] border-l-[#e0937a] bg-gradient-to-r from-[#e0937a]/[0.09] via-[#151210]/85 to-[#11100f]/75 p-6 sm:p-7 backdrop-blur-sm shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85),-8px_0_32px_-12px_rgba(224,147,122,0.28)] transition-all duration-300 ease-out hover:border-l-[#f3c1ae] hover:shadow-[0_20px_55px_-18px_rgba(0,0,0,0.9),-10px_0_40px_-10px_rgba(224,147,122,0.42)]">
              <span
                aria-hidden="true"
                className="block text-[#e0937a]/80 text-3xl leading-none mb-2 font-serif-elegant"
              >
                „
              </span>
              <p className="font-serif-elegant italic text-[18px] sm:text-[19px] leading-[1.6] text-[#efe7dd]/95">
                Generationenübergreifender Wohlstand beginnt damit, dass eine einzige Person in der Familie beschließt, es jetzt unbequem zu haben, damit es alle nach ihr später bequem haben können.
              </p>
              <footer className="mt-4 pt-3 border-t border-white/[0.07] text-[11px] font-medium tracking-[0.22em] uppercase text-[#e9a892]">
                — Werte für Generationen
              </footer>
            </blockquote>
          </div>

          <div className="relative lg:col-span-7 lg:pt-8 lg:pl-12 not-italic text-[15.5px] sm:text-[16px] leading-[1.78] text-[#cfc6ba] font-light space-y-5">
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
          </div>
        </div>
      </section>

      {/* MEINE MISSION */}
      <section
        id="mission"
        className="scroll-mt-[72px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden"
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

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-4">
              Meine Mission
            </h2>
            <h3 className="font-serif-elegant text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#efe7dd] tracking-[-0.02em] leading-[1.15]">
              Mein Ziel ist es, die Aktionärsquote in Deutschland von aktuell{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-0.5 leading-[1.22]">
                ca. 20 %
              </span>{" "}
              deutlich zu steigern.
            </h3>
            <div className="border-l border-[#e0937a]/45 pl-5 mt-7">
              <p className="not-italic text-[15.5px] sm:text-[16px] leading-[1.78] text-[#cfc6ba] font-light">
                Ich möchte dir zeigen, wie du deine Finanzen selbstbewusst in die eigene Hand nimmst. Komplett unabhängig, ehrlich und auf Augenhöhe. Ohne kompliziertes Fachwissen, dafür mit klaren, machbaren Schritten für deinen Alltag.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-white/[0.06]">
            {[
              {
                icon: UserCheck,
                title: "Individuelle Strategie",
                text: "Wünsche, Ziele und Sicherheitsbedürfnisse sind verschieden. Wir bauen keine Standard-Portfolios, sondern ein Setup, das exakt zu deinem Leben und Einkommen passt.",
              },
              {
                icon: ShieldCheck,
                title: "100 % Unabhängigkeit",
                text: "Keine Provisionen, keine versteckten Gebühren, keine Banken im Hintergrund. Meine Loyalität gilt ausschließlich dir und deinem langfristigen Erfolg.",
              },
              {
                icon: Settings,
                title: "Struktur & Umsetzung",
                text: "Wir reden nicht nur, wir setzen um. Von der Budget-Optimierung bis zur finalen, fehlerfreien Depot-Einrichtung begleite ich dich durch jeden operativen Schritt.",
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
                  className="group relative flex gap-4 sm:gap-5 items-start py-5 first:pt-0 last:pb-0 pl-4 -ml-4 rounded-r-xl transition-all duration-300 ease-out hover:bg-[#e0937a]/[0.04] before:content-[''] before:absolute before:left-0 before:top-4 before:bottom-4 before:w-[2px] before:bg-[#e0937a] before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100"
                >
                  <div className="mt-0.5 shrink-0 p-3 sm:p-3.5 rounded-xl border border-[#e0937a]/25 bg-[#e0937a]/[0.05] text-[#e0937a] transition-all duration-300 group-hover:border-[#e0937a]/60 group-hover:bg-[#e0937a]/[0.12] group-hover:shadow-[0_0_18px_rgba(224,147,122,0.22)]">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h4 className="text-lg sm:text-[19px] font-semibold text-[#efe7dd] mb-1.5 transition-colors duration-300 group-hover:text-[#f3c1ae]">
                      {item.title}
                    </h4>
                    <p className="not-italic text-[14.5px] leading-[1.68] text-[#cfc6ba]/90 font-light">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WERTE-LEISTE (4 SPALTEN) */}
      <section
        id="werte-leiste"
        className="scroll-mt-[72px] relative py-10 lg:py-12 bg-[#121110]/80 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/35 to-transparent"
        />
        <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-4 lg:gap-0 lg:divide-x lg:divide-white/[0.08]">
          {[
            { title: "16 Module", subtitle: "Strukturiert von Grund auf" },
            { title: "Unabhängig", subtitle: "Keine Banken, keine Provisionen" },
            { title: "Persönlich", subtitle: "Direkt & in deinem Tempo" },
            { title: "Klartext", subtitle: "Über Geld spricht man" },
          ].map((stat) => (
            <div
              key={stat.title}
              className="px-1 sm:px-4 lg:px-5 flex flex-col justify-center items-center text-center"
            >
              <h4 className="font-serif-elegant font-medium text-[21px] sm:text-[28px] lg:text-[30px] leading-[1.2] pb-1 bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(224,147,122,0.16)] whitespace-nowrap">
                {stat.title}
              </h4>
              <p className="text-[10.5px] sm:text-[11px] tracking-[0.18em] uppercase text-[#b8b0a6] mt-2 leading-relaxed">
                {stat.subtitle}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* VERGLEICH: BANK VS. YAGIBASAN CAPITAL */}
      <section
        id="vergleich"
        className="scroll-mt-[72px] relative py-16 sm:py-24 lg:pt-8 lg:pb-6 px-5 sm:px-6 md:px-12 lg:px-16 bg-[#1a1a1a] overflow-hidden"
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
                yc: "Locker, ehrlich und verständlich. Immer im direkten Gespräch mit mir.",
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
                          <td className="px-5 py-4 lg:py-2 align-top text-sm lg:text-[13.5px] font-light text-[#b8b0a6] leading-relaxed lg:leading-[1.42]">
                            {row.bank}
                          </td>
                          <td className="px-5 py-4 lg:py-2 align-top text-sm lg:text-[13.5px] font-normal text-[#efe7dd] leading-relaxed lg:leading-[1.42] bg-gradient-to-b from-[#e0937a]/[0.07] via-[#e0937a]/[0.03] to-[#e0937a]/[0.05] border-l border-[#e0937a]/30 hover:bg-none hover:bg-[#e0937a]/[0.11] hover:shadow-[inset_0_0_28px_rgba(224,147,122,0.14),inset_2px_0_0_rgba(224,147,122,0.75)] transition-all duration-300 ease-out">
                            {row.yc}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: Gestapelte Vergleichs-Karten */}
                <div className="md:hidden space-y-2.5">
                  {comparisonRows.map((row) => (
                    <div
                      key={row.topic}
                      className="rounded-2xl border border-white/10 bg-[#111111] p-4"
                    >
                      <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#e0937a] mb-2.5">
                        {row.topic}
                      </p>
                      <div className="mb-2.5 pb-2.5 border-b border-white/[0.07]">
                        <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#b8b0a6]/80 mb-1">
                          Bank &amp; Provisionsberatung
                        </p>
                        <p className="text-[13.5px] font-light text-[#b8b0a6] leading-[1.5]">
                          {row.bank}
                        </p>
                      </div>
                      <div className="border-l-2 border-[#e0937a]/70 bg-[#e0937a]/[0.04] pl-3 pr-2.5 py-2 rounded-r-lg shadow-[inset_0_1px_0_rgba(224,147,122,0.18)] transition-all duration-300 ease-out hover:bg-[#e0937a]/[0.10] active:bg-[#e0937a]/[0.12] hover:border-l-[#e9a892] active:border-l-[#e9a892] hover:shadow-[inset_0_0_26px_rgba(224,147,122,0.16)] active:shadow-[inset_0_0_26px_rgba(224,147,122,0.18)]">
                        <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#e9a892] mb-1">
                          Yagibasan Capital
                        </p>
                        <p className="text-[13.5px] font-normal text-[#efe7dd] leading-[1.5]">
                          {row.yc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}

          {/* Schlanker 2-Zahlen-Faktenstreifen */}
          <div className="mt-5 lg:mt-3 max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10 rounded-xl border border-white/10 bg-[#111111]/80">
            <div className="px-5 py-5 sm:px-7 sm:py-6 lg:py-2.5 lg:px-6 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
              <span className="font-serif-elegant text-3xl sm:text-4xl lg:text-[32px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap shrink-0">
                ~1 : 233
              </span>
              <p className="text-xs sm:text-[13px] font-light text-[#cfc6ba] leading-relaxed lg:leading-[1.45]">
                Verhältnis von Honorar-Finanzanlagenberatern zu provisionsbasierten Vermittlern in Deutschland (Quelle: DIHK-Register).
              </p>
            </div>
            <div className="px-5 py-5 sm:px-7 sm:py-6 lg:py-2.5 lg:px-6 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
              <span className="font-serif-elegant text-3xl sm:text-4xl lg:text-[32px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap shrink-0">
                ~36.000 €
              </span>
              <p className="text-xs sm:text-[13px] font-light text-[#cfc6ba] leading-relaxed lg:leading-[1.45]">
                Möglicher Kostenunterschied über 30 Jahre bei 200 €/Monat und 1,5 % statt 0,2 % Produktkosten p. a. (Modellrechnung).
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
              className="group min-h-[48px] lg:min-h-0 inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-7 py-3 lg:py-2.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(224,147,122,0.5)] transition-all duration-300 text-sm sm:text-base lg:text-[14.5px] cursor-pointer whitespace-nowrap"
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
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Wohlstand bedeutet, Vermögenswerte zu besitzen, die verdienen, während man schläft.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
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
        className="scroll-mt-[72px] relative py-14 lg:py-12 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden bg-[#111]"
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
          <div className="text-center mb-8 lg:mb-8">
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
          <div className="flex flex-col lg:flex-row items-center justify-center gap-10 sm:gap-14 lg:gap-28">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center group">
              <svg viewBox="0 0 100 100" className="-rotate-90 w-full h-full overflow-visible drop-shadow-[0_0_35px_rgba(224,147,122,0.25)]">
                <circle cx="50" cy="50" r="40" stroke="#222" strokeWidth="8" fill="none" />
                <circle cx="50" cy="50" r="40" stroke={colors.krypto} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.krypto / 100) * circumference} ${circumference}`} strokeDashoffset={kryptoOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "krypto" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "krypto" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(197,160,89,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)} />
                <circle cx="50" cy="50" r="40" stroke={colors.aktien} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.aktien / 100) * circumference} ${circumference}`} strokeDashoffset={aktienOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "aktien" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "aktien" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(224,147,122,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)} />
                <circle cx="50" cy="50" r="40" stroke={colors.etfs} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.etfs / 100) * circumference} ${circumference}`} strokeDashoffset={etfOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "etfs" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "etfs" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(239,231,221,0.6)]" : ""}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif-elegant tabular-nums transition-colors duration-500 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ color: centerData.color }}>{centerData.pct} %</span>
                <span className="text-[10.5px] tracking-[0.22em] uppercase text-[#b8b0a6] mt-1.5 transition-all duration-500">{centerData.label}</span>
              </div>
            </div>
            <div className="w-full max-w-md flex flex-col">
              <div className="space-y-1.5">
                <div className={`flex items-center justify-between py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "etfs" ? "bg-[#efe7dd]/10 scale-[1.02] border-[#efe7dd]/40 shadow-[0_0_20px_rgba(239,231,221,0.15)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_8px_rgba(239,231,221,0.6)]" style={{ backgroundColor: colors.etfs }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "etfs" ? "text-white" : ""}`}>Welt-ETFs</span>
                  </div>
                  <span className="text-gray-400 font-bold tabular-nums text-sm sm:text-base">{depotWerte.etfs} %</span>
                </div>
                <div className={`flex items-center justify-between py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "aktien" ? "bg-[#e0937a]/15 scale-[1.02] border-[#e0937a]/40 shadow-[0_0_20px_rgba(224,147,122,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(224,147,122,0.7)]" style={{ backgroundColor: colors.aktien }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "aktien" ? "text-[#e0937a]" : ""}`}>Einzelaktien</span>
                  </div>
                  <span className="text-gray-400 font-bold tabular-nums text-sm sm:text-base">{depotWerte.aktien} %</span>
                </div>
                <div className={`flex items-center justify-between py-2.5 lg:py-2 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "krypto" ? "bg-[#c5a059]/15 scale-[1.02] border-[#c5a059]/40 shadow-[0_0_20px_rgba(197,160,89,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(197,160,89,0.7)]" style={{ backgroundColor: colors.krypto }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "krypto" ? "text-[#c5a059]" : ""}`}>Krypto</span>
                  </div>
                  <span className="text-gray-400 font-bold tabular-nums text-sm sm:text-base">{depotWerte.krypto} %</span>
                </div>
              </div>
              <div className="mt-5 lg:mt-4 bg-gradient-to-r from-[#e0937a]/15 to-transparent p-5 lg:p-4 rounded-xl border border-[#e0937a]/30 shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.4)] relative overflow-hidden group hover:border-[#e0937a]/60 transition-colors">
                <Clock className="absolute -right-4 -top-4 w-20 h-20 sm:w-24 sm:h-24 text-[#e0937a] opacity-10 group-hover:scale-110 transition-transform duration-700" />
                <div className="relative z-10">
                  <h4 className="font-bold text-[#e0937a] tracking-wider uppercase text-xs sm:text-sm mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.3)]">Mein Ziel: Coast FIRE</h4>
                  <p className="text-xl sm:text-2xl font-serif-elegant text-[#efe7dd] mb-3.5 lg:mb-3">12. Juni 2030</p>
                  <div className="grid grid-cols-4 gap-2 sm:flex sm:gap-4">
                    <div className="text-center">
                      <div className="text-lg sm:text-2xl md:text-3xl font-bold tabular-nums bg-[#111] px-1.5 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Tage}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Tage</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg sm:text-2xl md:text-3xl font-bold tabular-nums bg-[#111] px-1.5 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Std}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Std</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg sm:text-2xl md:text-3xl font-bold tabular-nums bg-[#111] px-1.5 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Min}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Min</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg sm:text-2xl md:text-3xl font-bold tabular-nums bg-[#e0937a]/20 text-[#e0937a] px-1.5 sm:px-3 py-1 rounded border border-[#e0937a]/30 animate-pulse shadow-[0_0_20px_rgba(224,147,122,0.4)]">{timeLeft.Sek}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#e0937a] uppercase mt-1 tracking-widest">Sek</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3.5 lg:mt-3 px-5 py-4 lg:px-5 lg:py-3.5 border border-[#e0937a]/30 rounded-xl bg-gradient-to-r from-[#e0937a]/15 via-[#1a1a1a] to-[#111] flex justify-between items-center shadow-[0_10px_30px_rgba(224,147,122,0.2)] hover:shadow-[0_15px_40px_rgba(224,147,122,0.35)] hover:border-[#e0937a]/60 transition-all duration-500 relative overflow-hidden group">
                <div className="absolute inset-0 bg-[#e0937a] opacity-0 group-hover:opacity-5 transition-opacity duration-500"></div>
                <div className="relative z-10">
                  <span className="block text-[10px] text-[#e0937a] font-bold uppercase tracking-widest mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.4)]">Langfristiges Ziel</span>
                  <span className="text-base sm:text-lg font-bold text-[#efe7dd]">Full FIRE Status</span>
                </div>
                <span className="font-serif-elegant text-[#efe7dd] font-bold tabular-nums text-3xl sm:text-4xl drop-shadow-[0_0_15px_rgba(224,147,122,0.6)] relative z-10">2036</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INFLATION VS. INVESTIEREN */}
      <section
        id="rechner"
        className="scroll-mt-[72px] relative py-14 lg:py-8 lg:pb-6 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#1a1a1a] border-t border-white/5 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-8 lg:mb-6">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Die nackte Mathematik
            </h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px]">
              Das kostet dich{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                das Warten
              </span>
            </h3>
            <p className="text-[14.5px] leading-[1.55] text-[#cfc6ba] font-light max-w-2xl mx-auto mt-2.5">
              Jeden Tag, den dein Geld unverzinst auf dem Girokonto liegt, frisst die Inflation still und heimlich deine Kaufkraft auf. Lass uns ansehen, was aus <span className="text-[#efe7dd] font-semibold tabular-nums">{startkapital.toLocaleString("de-DE")} €</span> wird:
            </p>
          </div>
          <div className="bg-[#111] rounded-2xl border border-white/5 p-6 sm:p-8 lg:px-8 lg:py-6 shadow-[0_10px_40px_rgba(0,0,0,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/50 via-transparent to-[#e0937a]"></div>
            <div className="flex flex-col items-center justify-center">
              <div className="flex flex-wrap items-center justify-center gap-2.5 lg:gap-2" role="group" aria-label="Startbetrag wählen">
                {[5000, 10000, 25000].map((betrag) => (
                  <button
                    key={betrag}
                    type="button"
                    onClick={() => setStartkapital(betrag)}
                    className={`min-h-[44px] sm:min-h-0 px-3.5 sm:px-5 py-2 sm:py-2 rounded-full font-bold text-xs sm:text-sm tabular-nums transition-all duration-300 cursor-pointer ${
                      startkapital === betrag
                        ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105"
                        : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"
                    }`}
                  >
                    {betrag.toLocaleString("de-DE")} €
                  </button>
                ))}
              </div>
              <div className="mt-3 lg:mt-2.5 flex flex-wrap justify-center gap-2.5 lg:gap-2" role="group" aria-label="Anlagehorizont wählen">
                <button type="button" onClick={() => setCalcYears(5)} className={`min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 5 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 5 Jahren</button>
                <button type="button" onClick={() => setCalcYears(10)} className={`min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 10 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 10 Jahren</button>
                <button type="button" onClick={() => setCalcYears(20)} className={`min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 20 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 20 Jahren</button>
                <button type="button" onClick={() => setCalcYears(30)} className={`min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 30 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 30 Jahren</button>
              </div>
            </div>
            <div className="mt-6 lg:mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 lg:gap-10 items-center">
              <div className="text-center p-6 lg:px-6 lg:py-5 rounded-xl border border-red-900/30 bg-red-900/10 relative overflow-hidden group hover:border-red-900/50 transition-colors">
                <h4 className="text-lg sm:text-xl text-gray-300 font-medium mb-1.5">Girokonto / Sparbuch</h4>
                <p className="text-xs sm:text-sm text-gray-500 mb-3.5 lg:mb-3 font-light">Kaufkraft (bei ~3 % Inflation)</p>
                <div className="text-4xl lg:text-[40px] leading-[1.1] font-bold tabular-nums text-red-400/90 mb-3.5 lg:mb-3 font-serif-elegant">{kaufkraft.toLocaleString("de-DE")} €</div>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 text-red-400/90 bg-red-400/10 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium tabular-nums">
                  <TrendingDown className="w-3 h-3 sm:w-4 sm:h-4" /> Verlust von {(startkapital - kaufkraft).toLocaleString("de-DE")} €
                </div>
              </div>
              <div className="text-center p-6 lg:px-6 lg:py-5 rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/5 relative overflow-hidden group hover:border-[#e0937a]/60 hover:shadow-[0_0_30px_rgba(224,147,122,0.15)] transition-all duration-500">
                <h4 className="text-lg sm:text-xl text-[#efe7dd] font-medium mb-1.5">Investiert / Depot</h4>
                <p className="text-xs sm:text-sm text-gray-400 mb-3.5 lg:mb-3 font-light">Endwert (bei ~8 % Rendite p.a.)</p>
                <div className="text-4xl lg:text-[40px] leading-[1.1] font-bold tabular-nums text-[#e0937a] mb-3.5 lg:mb-3 font-serif-elegant drop-shadow-[0_0_10px_rgba(224,147,122,0.4)]">{etfWert.toLocaleString("de-DE")} €</div>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 text-green-400 bg-green-400/10 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium tabular-nums">
                  <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" /> Wachstum von {(etfWert - startkapital).toLocaleString("de-DE")} €
                </div>
              </div>
            </div>
            <p className="text-center text-[15.5px] lg:text-[16px] leading-[1.55] font-serif-elegant text-gray-400 mt-6 lg:mt-5 max-w-3xl mx-auto">
              Das ist kein Glückspiel, sondern reine Mathematik. Wer wartet, verliert jeden Tag bares Geld an ein fehlerhaftes System. Wer handelt, lässt die Zeit für sich arbeiten. Deine Zeit ist <span className="text-[#efe7dd] font-bold drop-shadow-[0_0_10px_rgba(224,147,122,0.4)]">JETZT!</span>
            </p>
            <p className="text-center text-[10px] sm:text-[11px] text-gray-500 mt-2.5 lg:mt-2 font-light max-w-xl mx-auto">
              *Beispielhafte historische Durchschnittswerte. Inflation entwertet dein Geld. Ein weltweit gestreuter Aktien-ETF brachte historisch durchschnittlich ca. 8 % Rendite pro Jahr.
            </p>
          </div>
        </div>
      </section>

      {/* QUOTE 3 */}
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-4xl lg:max-w-5xl mx-auto text-center text-balance">
            „Das größte Risiko ist, gar kein Risiko einzugehen.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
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
        className="scroll-mt-[72px] relative bg-[#1a1a1a] border-y border-[#e0937a]/15 py-14 lg:py-16 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.08)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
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
            <p className="not-italic text-[14.5px] leading-[1.55] text-[#cfc6ba] font-light max-w-2xl mx-auto mt-2.5">
              Rechne deine eigenen Zahlen durch, bevor wir ins Mentoring gehen.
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
                subtitle: "Langfrist-Hebel",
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
                  className="relative overflow-hidden bg-[#111] border border-white/5 p-4 sm:p-7 rounded-2xl text-left flex flex-col justify-between min-h-[140px] sm:min-h-[160px] group transition-all duration-500 cursor-pointer hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 min-w-0"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-3 sm:top-3 sm:right-4 font-serif-elegant text-[64px] sm:text-[84px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.1] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none select-none"
                  >
                    {tool.num}
                  </span>

                  <div className="relative z-10 w-10 h-10 sm:w-12 sm:h-12 bg-[#e0937a]/10 rounded-full flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(224,147,122,0.45)] transition-all duration-500">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a]" />
                  </div>

                  <div className="relative z-10 mt-5 min-w-0 w-full">
                    <span className="block font-serif-elegant text-[15px] sm:text-xl font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors leading-snug break-words">
                      {tool.title}
                    </span>
                    <span className="block text-[11px] sm:text-sm text-gray-400 font-light mt-1 leading-snug break-words">
                      {tool.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* DAS 16-MODUL MENTORING */}
      <section
        id="mentoring"
        className="scroll-mt-[72px] relative bg-[#111] py-16 lg:py-14 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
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
            <div className="max-w-3xl mx-auto mt-4 mb-8 border-t-2 border-[#e0937a]/70 px-6 py-4 bg-gradient-to-b from-[#e0937a]/[0.10] to-transparent rounded-b-xl text-left md:text-center">
              <p className="not-italic text-[14.5px] leading-[1.6] text-[#cfc6ba] font-light">
                Du möchtest eine intensive 1:1 Betreuung? Im Mentoring gehen wir deinen Vermögensaufbau ganz individuell an. Wir schaffen eine solide Struktur für deinen Alltag, besprechen die Basics und richten dein Portfolio gemeinsam und fehlerfrei ein.
              </p>
            </div>
          </div>

          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 items-stretch text-left">
            {[
              {
                num: "01",
                title: "Das Fundament & Der Neustart",
                text: "Wir räumen deine Finanzen ein für alle Mal gründlich auf. Wir starten ganz am Anfang und klären einfach und logisch, was Geld überhaupt ist, wie unser modernes Geldsystem funktioniert und warum einfaches Sparen auf dem Sparbuch dich durch die Inflation garantiert ärmer macht. Danach decken wir versteckte Kostenfresser auf, stoppen unüberlegte Spontankäufe und kündigen überflüssige Abos direkt im Live-Call.",
                result:
                  "Ein eiserner Notgroschen für ruhigen Schlaf und ein fehlerfrei eingerichtetes Depot. Du verstehst ab jetzt die Spielregeln des Geldes, hast jeden Monat mehr Cash zum Investieren freigeschaufelt und bist zu 100\u00A0% startbereit.",
              },
              {
                num: "02",
                title: "Die Basics & Dein ETF-Sparplan",
                text: "Wir stellen deine Finanzen auf ein logisches Kontensystem um und automatisieren deine Sparrate komplett. Ohne, dass du jeden Monat manuell eingreifen musst. Du lernst die wichtigsten Grundlagen der Finanzwelt, wie Zinseszins, Diversifikation und Indexfonds funktionieren – ganz ohne kompliziertes Fachchinesisch.",
                result:
                  "Dein erstes großes Sicherheitsnetz steht. Ein solider Kern aus weltweiten ETFs läuft ab jetzt zu 100 % auf Autopilot im Hintergrund. Dein Geld arbeitet für dich, während du schläfst.",
              },
              {
                num: "03",
                title: "Der Turbo (Deine ersten Einzelaktien)",
                text: "Jetzt schalten wir den Zusatz-Motor für dein Depot ein. Wir gehen gemeinsam in die Praxis und machen Schritt für Schritt deine ersten Käufe von ausgewählten Qualitätsaktien (Satelliten). Du lernst, zu welchen Uhrzeiten man einkauft und wie du dich komplett von nervösen Börsen-News abschottest.",
                result:
                  "Du beherrschst einen glasklaren, logischen Filter für starke Unternehmen. Du investierst ab jetzt nur noch in krisensichere Firmen mit echten Gewinnen, die du in 3 einfachen Sätzen selbst erklären kannst.",
              },
              {
                num: "04",
                title: "Absicherung & Deine Freiheit",
                text: "Wir bereiten dich perfekt auf schlechte Zeiten an der Börse vor, damit du bei einem Crash keine Panik bekommst, sondern die Ruhe bewahrst und die Schnäppchenkurse für dich nutzt. Gleichzeitig planen wir ganz konkret, ab wann du finanziell komplett auf eigenen Beinen stehen kannst und berechnen dein Exit-Szenario.",
                result:
                  "Du hast das richtige Mindset und kennst deine exakten Zahlen für die finanzielle Unabhängigkeit. Du bist ab jetzt dein eigener, absolut sicherer und unabhängiger Finanzchef.",
              },
            ].map((phase) => (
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
                  <h4 className="font-serif-elegant font-normal text-[19px] leading-[1.25] text-[#efe7dd] mt-2 mb-3 pr-6">
                    {phase.title}
                  </h4>
                  <p className="not-italic text-[13px] leading-[1.6] text-[#b8b0a6] font-light">
                    {phase.text}
                  </p>
                </div>
                <div className="relative z-10 mt-4 pt-3.5 border-t border-white/[0.07]">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] mb-1.5 block">
                    Dein Ergebnis
                  </span>
                  <p className="not-italic text-[12.5px] leading-[1.55] text-[#efe7dd]/90 font-normal">
                    {phase.result}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 100-Euro-Challenge als schlankes Quer-Banner */}
          <div className="max-w-7xl mx-auto mt-5 rounded-2xl border border-[#e0937a]/25 border-l-[3px] border-l-[#e0937a] bg-gradient-to-r from-[#e0937a]/[0.08] via-[#151210]/90 to-[#11100f]/80 p-5 lg:px-7 lg:py-5 relative overflow-hidden text-left">
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3.5">
                <Target className="w-6 h-6 text-[#e0937a] shrink-0 drop-shadow-[0_0_8px_rgba(224,147,122,0.45)]" />
                <h4 className="font-serif-elegant font-normal text-xl text-[#efe7dd]">
                  Das Yagibasan Extra: Die{" "}
                  <span className="whitespace-nowrap">100-Euro-Challenge</span>
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-8">
                <div>
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] block mb-1">
                    Was wir machen:
                  </span>
                  <p className="not-italic text-[13px] leading-[1.6] text-[#cfc6ba] font-light">
                    Wir fangen sofort in der ersten Woche an, echtes Geld für dich freizuschaufeln. Statt nur über die Börse zu reden, machen wir die 100-Euro-Challenge: Wir durchleuchten gemeinsam deine laufenden Fixkosten und alten Verträge im Live-Call.
                  </p>
                </div>
                <div className="md:border-l md:border-white/[0.07] md:pl-8">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#e0937a] block mb-1">
                    Dein direkter Mehrwert:
                  </span>
                  <p className="not-italic text-[13px] leading-[1.6] text-[#cfc6ba] font-light">
                    Aus Erfahrung zeigt sich: Bei den allermeisten Teilnehmern finden wir versteckte Potenziale von 50 bis über 100 Euro im Monat, die sich ohne jeglichen Verzicht auf Lebensqualität sofort einsparen lassen. Damit hat sich ein großer Teil deines Mentorings schon in der ersten Woche im echten Leben von ganz alleine refinanziert.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 flex justify-center">
            <a href="#" onClick={handleOpenModal} className="group flex items-center gap-3 sm:gap-4 bg-[#1a1a1a] border-2 border-[#e0937a] text-[#e0937a] font-bold px-8 sm:px-10 py-4 sm:py-5 rounded-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_40px_rgba(224,147,122,0.5)] transition-all duration-300 relative z-10 text-sm sm:text-base">
              Zum Erstgespräch bewerben
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>
        </div>
      </section>

      {/* PASST DAS ZU DIR? */}
      <section
        id="eignung"
        aria-labelledby="eignung-heading"
        className="scroll-mt-[72px] relative bg-[#0a0a0a] border-t border-white/[0.06] py-16 sm:py-24 px-4 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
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
          <div className="relative mt-10 md:mt-14 rounded-3xl overflow-hidden border border-white/[0.08] bg-[#111111]/90 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]">
            {/* Signature Top-Edge Hairline */}
            <div
              aria-hidden="true"
              className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/55 to-transparent"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
              {/* Linke Spalte: Richtig */}
              <div className="relative bg-[#e0937a]/[0.038] shadow-[inset_0_1px_0_rgba(224,147,122,0.35)] p-6 sm:p-8 md:p-10 lg:p-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(224,147,122,0.14),transparent_60%)]"
                />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 border-b border-[#e0937a]/25 pb-5 mb-2">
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
                        className="group flex items-start gap-3.5 sm:gap-4 py-4 sm:py-5 hover:bg-[#e0937a]/[0.08] hover:shadow-[inset_0_0_24px_rgba(224,147,122,0.10)] transition-all duration-300 ease-out md:-mx-3 md:px-3 md:rounded-xl"
                      >
                        <span
                          aria-hidden="true"
                          className="w-7 h-7 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.08] flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300 ease-out group-hover:border-[#e0937a]/70 group-hover:shadow-[0_0_12px_rgba(224,147,122,0.28)]"
                        >
                          <Check className="w-3.5 h-3.5 text-[#e0937a]" strokeWidth={2.25} />
                        </span>
                        <span className="text-[15px] leading-[1.65] font-light text-[#efe7dd]/95">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Rechte Spalte: Falsch */}
              <div className="relative bg-[#0d0c0c]/70 p-6 sm:p-8 md:p-10 lg:p-12">
                <div className="flex items-center gap-3 border-b border-white/[0.08] pb-5 mb-2">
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
                      className="flex items-start gap-3.5 sm:gap-4 py-4 sm:py-5"
                    >
                      <span
                        aria-hidden="true"
                        className="w-7 h-7 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 mt-0.5"
                      >
                        <Minus className="w-3.5 h-3.5 text-[#8f877d]" strokeWidth={2.25} />
                      </span>
                      <span className="text-[15px] leading-[1.65] font-light text-[#b8b0a6]">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Integrierte Abschluss-Leiste */}
            <div className="border-t border-white/[0.08] bg-[#0e0d0c]/90 px-6 sm:px-8 md:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-sm sm:text-[15px] text-[#cfc6ba] font-light text-center sm:text-left leading-relaxed text-balance">
                Wenn du dich{" "}
                <span className="md:hidden">oben</span>
                <span className="hidden md:inline">links</span>{" "}
                wiederfindest, lass uns kurz sprechen.
              </p>
              <button
                type="button"
                onClick={handleOpenModal}
                className="group min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-7 py-3.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(224,147,122,0.5)] transition-all duration-300 text-sm sm:text-base cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SO LÄUFT DAS MENTORING AB */}
      <section
        id="ablauf"
        aria-labelledby="ablauf-heading"
        className="scroll-mt-[72px] relative bg-[#0a0a0a] border-t border-white/[0.06] py-14 lg:py-10 px-4 sm:px-6 md:px-10 lg:px-12 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_45%_at_50%_15%,rgba(224,147,122,0.07),transparent_70%)]"
        />
        <div className="relative z-10">
          {/* Kopfzeile */}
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
            <p className="not-italic text-sm md:text-[15px] leading-relaxed text-[#cfc6ba] font-light mt-2.5 max-w-4xl mx-auto">
              Vom ersten Fragebogen bis zu deinem fertigen Setup – klar strukturiert, persönlich und in deinem Tempo.
            </p>
          </div>

          <div className="mt-7 lg:mt-6">
            {/* Desktop Fortschritts-Leiste – exakt über den 4 Spalten zentriert */}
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

            {/* 4-Spalten-Grid (2×2 auf Tablet 1024px, 4 nebeneinander ab xl 1280px) */}
            <div className="max-w-7xl mx-auto px-1 sm:px-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-4 items-stretch">
              {[
                {
                  num: "01",
                  meta: "VORAB · 27 FRAGEN",
                  title: "Onboarding-Fragebogen",
                  text: "Nach deiner Eintragung schicke ich dir meinen Fragebogen per Mail. Darin geht es in Ruhe um dein Einkommen, deine Ausgaben, Rücklagen, bisherige Erfahrungen, offene Fragen und deine Ziele. So starten wir vorbereitet – und du merkst selbst direkt, wo du gerade stehst.",
                },
                {
                  num: "02",
                  meta: "ONLINE · PERSÖNLICH",
                  title: "Kostenloses Erstgespräch",
                  text: "Im Gespräch lernen wir uns kennen und gehen deinen ausgefüllten Fragebogen gemeinsam durch. Ich gebe dir eine ehrliche Einschätzung zu deiner aktuellen Situation und wir klären in Ruhe, ob die Zusammenarbeit für beide Seiten Sinn ergibt – ohne Verkaufsdruck und ohne etwas direkt entscheiden zu müssen.",
                },
                {
                  num: "03",
                  meta: "4 WOCHEN · 16 MODULE",
                  title: "Gemeinsamer Aufbau im 1:1",
                  text: "Wenn es passt, gehen wir alle 16 Module Schritt für Schritt an deinen echten Zahlen durch: wie unser Geldsystem und Inflation wirken, welche eigenen Denkmuster dich bremsen, wie du deine Ausgaben sauber ordnest und eine klare Vermögensbilanz aufstellst. Dazu kommen Kontenstruktur, ETFs und echte Kosten, Orderzeiten, Spread und Steuern, die wichtigsten Denkfehler an der Börse, die Auswahl von Einzelaktien anhand von Geschäftsmodell und Cashflow – bis hin zu Rebalancing, ruhigem Handeln in Krisen und der realistischen Planung deiner Entnahmephase.",
                },
                {
                  num: "04",
                  meta: "ÜBERGABE & ABSCHLUSS",
                  title: "Dashboard & Manifest",
                  text: "Am Ende bekommst du den Zugangscode für alle Bereiche deines Finanz-Dashboards sowie dein vollständiges Investment-Manifest als PDF – mit den sechs Grundsätzen und unserer gemeinsamen Unterschrift. Ab dann triffst du deine Entscheidungen selbstständig und aus eigenem Verständnis heraus, ohne auf mich oder einen Berater angewiesen zu sein.",
                },
              ].map((step) => (
                <article
                  key={step.num}
                  className="group relative overflow-hidden flex flex-col h-full rounded-2xl border border-white/[0.07] bg-[#141312]/90 p-5 lg:p-5 before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:bg-gradient-to-r before:from-transparent before:via-[#e0937a]/80 before:to-transparent before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100 hover:border-[#e0937a]/45 hover:bg-[#171514] hover:shadow-[0_18px_45px_-20px_rgba(224,147,122,0.32)] hover:-translate-y-0.5 transition-all duration-300 ease-out"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="tabular-nums text-[11px] font-semibold tracking-[0.12em] text-[#e9a892] border border-[#e0937a]/40 bg-[#e0937a]/[0.08] rounded-full w-8 h-8 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:border-[#e0937a]/70 group-hover:bg-[#e0937a]/15 group-hover:text-[#f3c1ae] group-hover:shadow-[0_0_16px_rgba(224,147,122,0.28)]">
                      {step.num}
                    </span>
                    <span className="text-[9.5px] font-medium tracking-[0.16em] uppercase text-[#b8b0a6] text-right">
                      {step.meta}
                    </span>
                  </div>
                  <h3 className="font-serif-elegant font-normal text-[19px] leading-[1.25] text-[#efe7dd] mt-3 mb-2.5 transition-colors duration-300 group-hover:text-[#f3c1ae]">
                    {step.title}
                  </h3>
                  <div
                    aria-hidden="true"
                    className="h-px w-full bg-gradient-to-r from-[#e0937a]/55 via-[#e0937a]/20 to-transparent mb-3.5 transition-all duration-300 group-hover:from-[#f3c1ae]/85 group-hover:via-[#e0937a]/40"
                  />
                  <p className="not-italic text-[12.5px] xl:text-[13px] leading-[1.52] font-light text-[#b8b0a6]">
                    {step.text}
                  </p>
                </article>
              ))}
            </div>

            {/* Untere Abschluss-Leiste */}
            <div className="max-w-7xl mx-auto mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-3.5 rounded-2xl border border-white/[0.07] bg-[#141312]/70">
              <p className="not-italic text-sm text-[#cfc6ba] font-light text-center sm:text-left leading-relaxed">
                Du entscheidest nach dem Erstgespräch in Ruhe, ob wir zusammenarbeiten – kein Abo, keine Bindung danach.
              </p>
              <button
                type="button"
                onClick={handleOpenModal}
                className="group min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-2.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(224,147,122,0.5)] transition-all duration-300 text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FINANZ-DASHBOARD SHOWCASE */}
      <FinanzDashboardShowcase
        onOpenDashboard={handleOpenDashboard}
        onOpenAudit={handleOpenModal}
      />

      {/* QUOTE 4 */}
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-3xl mx-auto text-center">
            „Der erste Schritt, um irgendwohin zu gelangen, besteht darin, zu entscheiden, dass man nicht dort bleiben wird, wo man gerade ist.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              J.P. Morgan
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {/* WÄHLE DEINEN WEG (2 klare Wege) */}
      <section id="pakete" className="scroll-mt-[72px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.07)_0%,transparent_68%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-12 sm:mb-14">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">
              Ehrlich &amp; transparent
            </p>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-3 sm:mb-4">
              Wähle deinen{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Weg
              </span>
            </h3>
            <p className="not-italic text-[#cfc6ba] font-light text-sm sm:text-base max-w-xl mx-auto">
              Starte kostenfrei in deinem Tempo oder geh den Aufbau persönlich im 1:1 Mentoring an.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto items-stretch">
            {/* Links – Kostenloser Start */}
            <div className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col hover:border-white/20 transition-all duration-300">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-400 mb-2">
                Einstieg
              </p>
              <h4 className="text-2xl sm:text-3xl font-serif-elegant font-bold text-[#efe7dd] mb-3">
                Kostenloser Start
              </h4>
              <div className="mb-6 pb-5 border-b border-white/10">
                <span className="text-3xl sm:text-4xl font-bold text-[#efe7dd] tabular-nums">0 €</span>
                <span className="ml-2 text-xs sm:text-sm text-gray-400 font-light">/ dauerhaft frei</span>
              </div>
              <ul className="space-y-3.5 mb-8 flex-1 text-sm text-gray-300 font-light">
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
                  <span>Vorschau aufs Finanz-Dashboard ohne Login</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] shrink-0 mt-0.5" />
                  <span>Regelmäßige Impulse per Newsletter</span>
                </li>
              </ul>
              <a
                href="#budgetplaner"
                onClick={(e) => handleMenuAnchorClick(e, "#budgetplaner")}
                className="w-full min-h-[48px] inline-flex items-center justify-center border border-[#e0937a]/45 text-[#efe7dd] font-semibold px-6 py-3.5 rounded-sm hover:border-[#e0937a] hover:bg-[#e0937a]/10 hover:text-[#e0937a] transition-all duration-300 text-sm sm:text-base whitespace-nowrap"
              >
                Budgetplaner &amp; Rechner nutzen
              </a>
            </div>

            {/* Rechts – 1:1 Mentoring (Hauptfokus) */}
            <div className="relative overflow-hidden bg-gradient-to-b from-[#1d1815] via-[#1a1a1a] to-[#151210] border border-[#e0937a]/45 rounded-2xl p-6 sm:p-8 flex flex-col shadow-[0_18px_50px_-15px_rgba(224,147,122,0.28)] hover:border-[#e0937a]/70 hover:shadow-[0_22px_60px_-15px_rgba(224,147,122,0.4)] transition-all duration-500">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#e0937a]/[0.12] blur-3xl"
              />
              <div className="relative z-10 flex flex-col flex-1">
                <span className="inline-flex w-fit items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a] mb-3 whitespace-nowrap">
                  Persönliche Begleitung
                </span>
                <h4 className="text-2xl sm:text-3xl font-serif-elegant font-bold text-[#efe7dd] mb-3">
                  1:1 Mentoring
                </h4>
                <div className="mb-6 pb-5 border-b border-[#e0937a]/20">
                  <span className="text-2xl sm:text-3xl font-bold text-[#e0937a]">Auf Anfrage</span>
                  <span className="block sm:inline sm:ml-2 text-xs sm:text-sm text-gray-300 font-light mt-0.5 sm:mt-0">
                    · nach Erstgespräch
                  </span>
                </div>
                <ul className="space-y-3.5 mb-8 flex-1 text-sm text-[#efe7dd]/90 font-light">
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
                      Voller Zugang zum <strong className="font-semibold text-[#efe7dd]">Finanz-Dashboard</strong> (mit persönlichem Zugangscode &amp; PDF-Export)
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
                  className="group w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-3.5 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(224,147,122,0.55)] transition-all duration-300 text-sm sm:text-base cursor-pointer whitespace-nowrap"
                >
                  <span>Kostenloses Erstgespräch</span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-400 text-center mt-6 font-light leading-relaxed max-w-2xl mx-auto">
            Eine bezahlte Community ist perspektivisch geplant – aktuell liegt der volle Fokus auf dem kostenlosen Einstieg und dem persönlichen 1:1 Mentoring.
          </p>
        </div>
      </section>

      {/* QUOTE 5 */}
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-3xl mx-auto text-center">
            „Beherrsche deine Emotionen, oder sie werden dich beherrschen.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#e0937a]/65" />
            <span className="bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent text-[10.5px] sm:text-[11px] font-medium tracking-[0.28em] uppercase drop-shadow-[0_0_12px_rgba(224,147,122,0.38)] whitespace-nowrap">
              Stoisches Prinzip
            </span>
            <span aria-hidden="true" className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#e0937a]/65" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
      </div>

      {/* NEWSLETTER */}
      <section id="newsletter" className="scroll-mt-[72px] relative py-10 sm:py-12 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden border-y border-[#e0937a]/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,rgba(224,147,122,0.06)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto bg-gradient-to-r from-[#e0937a] to-[#c07a63] p-[2px] rounded-xl shadow-[0_0_35px_rgba(224,147,122,0.3)] hover:shadow-[0_0_50px_rgba(224,147,122,0.4)] transition-shadow duration-500">
          <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 rounded-[10px]">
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
              <p className="text-gray-300 font-light text-sm sm:text-base max-w-xl leading-relaxed">
                In meinem Newsletter teile ich regelmäßig und kostenlos, was mich gerade an der Börse beschäftigt, spannende Markt-Updates und klare Strategien für den Vermögensaufbau.
              </p>
            </div>
            <div className="w-full md:w-auto md:min-w-[320px] flex flex-col gap-3 sm:gap-4 mt-2 md:mt-0">
              {!isNewsletterSuccess ? (
                <form onSubmit={handleNewsletterSubmit} className="flex flex-col gap-3 sm:gap-4 w-full max-w-sm mx-auto md:mx-0">
                  <input
                    type="email"
                    name="EMAIL"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Deine E-Mail-Adresse"
                    required
                    className="w-full min-h-[48px] bg-[#0f0e0d] border border-white/[0.1] px-4 sm:px-5 py-3 rounded-sm text-[#efe7dd] placeholder:text-[#7a736a] focus:outline-none focus:border-[#e0937a]/60 focus:ring-1 focus:ring-[#e0937a]/30 transition-colors text-sm sm:text-base"
                  />
                  <button
                    type="submit"
                    disabled={!newsletterConsent || isNewsletterSubmitting}
                    className="w-full min-h-[48px] text-center font-bold px-6 sm:px-8 py-3 rounded-sm whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base bg-gradient-to-r from-[#e0937a]/20 via-[#e0937a]/15 to-[#c97a63]/20 border border-[#e0937a]/50 text-[#f3c1ae] hover:from-[#e0937a] hover:to-[#c97a63] hover:text-[#11100f] hover:border-transparent hover:shadow-[0_0_24px_rgba(224,147,122,0.3)] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:from-[#e0937a]/20 disabled:hover:via-[#e0937a]/15 disabled:hover:to-[#c97a63]/20 disabled:hover:text-[#f3c1ae] disabled:hover:border-[#e0937a]/50 disabled:hover:shadow-none"
                  >
                    {isNewsletterSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Wird gesendet...
                      </>
                    ) : (
                      "Kostenlos mitlesen"
                    )}
                  </button>
                  <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group">
                    <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        required
                        checked={newsletterConsent}
                        onChange={(e) => setNewsletterConsent(e.target.checked)}
                        className="peer appearance-none w-4 h-4 shrink-0 rounded-[4px] border border-[#e0937a]/45 bg-[#141312] checked:bg-[#e0937a] checked:border-[#e0937a] focus:outline-none focus:ring-1 focus:ring-[#e0937a]/40 cursor-pointer transition-colors"
                      />
                      <Check
                        className="pointer-events-none absolute w-3 h-3 text-[#11100f] opacity-0 peer-checked:opacity-100 transition-opacity"
                        strokeWidth={3}
                      />
                    </span>
                    <span className="not-italic text-[10.5px] sm:text-[11px] text-[#b8b0a6] font-light leading-relaxed text-left">
                      Ich habe die <a href="#datenschutz" className="text-[#e0937a] hover:underline transition-all">Datenschutzerklärung</a> zur Kenntnis genommen und stimme zu, dass meine Angaben zur Kontaktaufnahme und für Rückfragen dauerhaft gespeichert werden.
                    </span>
                  </label>
                </form>
              ) : (
                <div className="bg-[#e0937a]/10 border border-[#e0937a]/30 rounded-sm p-4 sm:p-5 flex items-start gap-3 shadow-[inset_0_0_15px_rgba(224,147,122,0.1)] max-w-sm mx-auto md:mx-0">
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

      {}
      <section id="budgetplaner" className="scroll-mt-[72px] relative bg-[#1a1a1a] py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(224,147,122,0.08)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col-reverse lg:flex-row items-center gap-10 sm:gap-12 lg:gap-24">
          <div className="w-full lg:w-1/2">
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">Für deinen Start</h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-4 sm:mb-6">
              Der einfache{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Budgetplaner
              </span>
            </h3>
            <div className="border-l-4 border-[#e0937a] pl-5 sm:pl-6 py-3 sm:py-4 mb-6 sm:mb-8 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.3)]">
              <p className="not-italic text-[#efe7dd] font-light text-sm sm:text-base leading-relaxed">
                Ein guter Überblick ist die halbe Miete. Wenn du anfangen möchtest, deine Finanzen in den Griff zu bekommen, lade dir kostenlos meine Excel-Vorlage herunter. Simpel, alltagstauglich und ohne unnötigen Schnickschnack.
              </p>
            </div>
            {!isBudgetSuccess ? (
              <form onSubmit={handleBudgetSubmit} className="flex flex-col gap-3 sm:gap-4 w-full">
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <input
                    type="email"
                    name="email"
                    placeholder="Deine E-Mail-Adresse"
                    className="flex-1 min-h-[48px] bg-[#0f0e0d] border border-white/[0.1] px-4 sm:px-5 py-3 rounded-sm text-[#efe7dd] placeholder:text-[#7a736a] focus:outline-none focus:border-[#e0937a]/60 focus:ring-1 focus:ring-[#e0937a]/30 transition-colors text-sm sm:text-base"
                    required
                  />
                  <button
                    type="submit"
                    disabled={!budgetConsent || isBudgetSubmitting}
                    className="w-full sm:w-fit min-h-[48px] font-bold px-6 sm:px-8 py-3 rounded-sm whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base bg-gradient-to-r from-[#e0937a]/20 via-[#e0937a]/15 to-[#c97a63]/20 border border-[#e0937a]/50 text-[#f3c1ae] hover:from-[#e0937a] hover:to-[#c97a63] hover:text-[#11100f] hover:border-transparent hover:shadow-[0_0_24px_rgba(224,147,122,0.3)] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:from-[#e0937a]/20 disabled:hover:via-[#e0937a]/15 disabled:hover:to-[#c97a63]/20 disabled:hover:text-[#f3c1ae] disabled:hover:border-[#e0937a]/50 disabled:hover:shadow-none"
                  >
                    {isBudgetSubmitting ? (
                      <><Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Sendet...</>
                    ) : (
                      <><BookOpen className="w-4 h-4 sm:w-5 sm:h-5" /> Planer sichern</>
                    )}
                  </button>
                </div>
                <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group mt-1 sm:mt-2">
                  <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
                    <input
                      type="checkbox"
                      required
                      checked={budgetConsent}
                      onChange={(e) => setBudgetConsent(e.target.checked)}
                      className="peer appearance-none w-4 h-4 shrink-0 rounded-[4px] border border-[#e0937a]/45 bg-[#141312] checked:bg-[#e0937a] checked:border-[#e0937a] focus:outline-none focus:ring-1 focus:ring-[#e0937a]/40 cursor-pointer transition-colors"
                    />
                    <Check
                      className="pointer-events-none absolute w-3 h-3 text-[#11100f] opacity-0 peer-checked:opacity-100 transition-opacity"
                      strokeWidth={3}
                    />
                  </span>
                  <span className="not-italic text-[10.5px] sm:text-[11px] md:text-xs text-[#b8b0a6] font-light leading-relaxed text-left">
                    Ich habe die <a href="#datenschutz" className="text-[#e0937a] hover:underline transition-all">Datenschutzerklärung</a> zur Kenntnis genommen und stimme zu, dass meine Angaben zur Kontaktaufnahme und für Rückfragen dauerhaft gespeichert werden.
                  </span>
                </label>
              </form>
            ) : (
              <div className="bg-[#e0937a]/10 border border-[#e0937a]/30 rounded-sm p-4 sm:p-6 flex items-center gap-3 sm:gap-4 shadow-[inset_0_0_15px_rgba(224,147,122,0.1)] w-full">
                <Check className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] flex-shrink-0" />
                <p className="text-[#efe7dd] text-sm sm:text-base leading-relaxed font-light">
                  Erfolgreich! Ich habe deine Anfrage erhalten und schicke dir den Planer in Kürze per E-Mail zu.
                </p>
              </div>
            )}
            <p className="text-[10px] sm:text-[11px] text-gray-500 mt-4 font-light">100% Kostenlos. Kein Spam. Jederzeit abmeldbar.</p>
          </div>
          <div className="w-full lg:w-1/2 flex justify-center">
            <div className="w-full max-w-lg bg-[#222] border border-[#e0937a]/40 rounded-lg shadow-[0_0_40px_rgba(224,147,122,0.25)] flex flex-col relative overflow-hidden group hover:border-[#e0937a]/70 hover:shadow-[0_0_60px_rgba(224,147,122,0.4)] transition-all duration-500">
              <div className="absolute top-0 left-0 w-full h-6 sm:h-8 bg-[#333] flex items-center px-3 sm:px-4 gap-1.5 sm:gap-2 border-b border-black/50 z-20">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-500"></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-yellow-500"></div>
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-500"></div>
              </div>
              <div className="w-full flex-1 pt-6 sm:pt-8 relative overflow-hidden bg-[#111]">
                <img 
                  src="/Budgetplaner.png" 
                  alt="Budgetplaner Vorschau" 
                  className="w-full h-auto object-contain opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111] via-[#111]/40 to-transparent pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 w-full flex flex-col items-center justify-end z-10 text-center pb-4 sm:pb-6">
                  <h4 className="font-serif-elegant text-lg sm:text-xl mb-1.5 sm:mb-2 text-[#efe7dd] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Budgetplaner Vorlage</h4>
                  <p className="text-[10px] sm:text-xs text-[#e0937a] uppercase tracking-widest font-bold bg-black/60 px-3 py-1 rounded-full backdrop-blur-sm border border-[#e0937a]/30 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">Kostenlos für dich</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EMPFEHLUNGEN */}
      <section className="relative py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 border-t border-white/5 overflow-hidden bg-[#1a1a1a]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto text-center">
          <div>
            <h2 className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#e0937a] mb-2">Die Basics</h2>
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-10 sm:mb-12">
              Meine{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Empfehlungen
              </span>
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 text-left">
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">Trade Republic</h4>
              <p className="not-italic text-xs sm:text-sm text-[#b8b0a6] font-light leading-relaxed">Sehr anfängerfreundlich und günstig. Perfekt, um deine ersten ETF-Sparpläne ganz automatisch laufen zu lassen.</p>
            </a>
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">Scalable Capital</h4>
              <p className="not-italic text-xs sm:text-sm text-[#b8b0a6] font-light leading-relaxed">Eine tolle Alternative mit einer riesigen Auswahl an ETFs und einer sehr aufgeräumten App.</p>
            </a>
            <a href="#" className="group block bg-[#141312]/90 border border-white/[0.08] p-6 sm:p-8 rounded-2xl transition-all duration-300 ease-out hover:border-[#e0937a]/40 hover:bg-[#171514] hover:shadow-[0_14px_38px_-20px_rgba(224,147,122,0.28)] relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant font-normal mb-2 sm:mb-3 text-[#efe7dd]">ING</h4>
              <p className="not-italic text-xs sm:text-sm text-[#b8b0a6] font-light leading-relaxed">Für mich die beste Bank für das ganz normale Girokonto und um den wichtigen Notgroschen sicher aufzubewahren.</p>
            </a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-[72px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.05)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="text-center mb-10 sm:mb-14">
            <h3 className="font-serif-elegant font-normal text-[#efe7dd] tracking-[-0.02em] leading-[1.12] text-3xl sm:text-4xl lg:text-[42px] mb-3 sm:mb-4">
              Hast du noch{" "}
              <span className="inline-block italic font-serif-elegant font-normal bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] pb-2.5 -mb-2.5 pr-2 leading-[1.22]">
                Fragen?
              </span>
            </h3>
            <p className="not-italic text-[#cfc6ba] font-light text-sm sm:text-base text-balance">Bevor du dich entscheidest, findest du hier die wichtigsten Antworten rund um die Pakete und das Mentoring.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className={`border rounded-lg transition-all duration-300 ${
                  index === faqs.length - 1 && faqs.length % 2 === 1
                    ? "md:col-span-2 md:max-w-[calc(50%-0.75rem)] md:mx-auto w-full"
                    : ""
                } ${openFaq === index ? "bg-gradient-to-r from-[#e0937a]/15 to-transparent border-[#e0937a]/50 shadow-[0_5px_20px_rgba(224,147,122,0.2)]" : "bg-[#1a1a1a] border-white/10 hover:border-[#e0937a]/30 hover:bg-[#e0937a]/5 hover:shadow-[0_5px_15px_rgba(224,147,122,0.1)]"}`}
              >
                <button onClick={() => toggleFaq(index)} className="w-full min-h-[48px] flex items-center justify-between p-4 sm:p-6 text-left focus:outline-none">
                  <span className="font-semibold text-sm sm:text-[15px] text-[#efe7dd] pr-4">{faq.question}</span>
                  <ChevronDown className={`w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0 transition-transform duration-300 ${openFaq === index ? "rotate-180" : ""}`} />
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${openFaq === index ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <p className="not-italic p-4 sm:p-6 pt-0 text-[#b8b0a6] leading-relaxed font-light text-xs sm:text-sm">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* QUOTE 6 */}
      <div className="w-full bg-[#0a0a0a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/25 to-transparent"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent pointer-events-none" />
        <div className="relative z-10 py-8 lg:py-7 px-6">
          <p className="font-serif-elegant italic text-lg sm:text-[21px] leading-[1.45] text-[#efe7dd]/95 max-w-3xl mx-auto text-center">
            „Das Schicksal mischt die Karten, aber du spielst das Spiel.“
          </p>
          <div className="mt-3.5 flex items-center justify-center gap-3 sm:gap-4 not-italic">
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
      />

      {}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/90 sm:bg-black/80 backdrop-blur-md overflow-y-auto"
        >
          <div className="relative w-full h-full sm:h-auto sm:max-w-4xl bg-[#111] sm:border border-[#e0937a]/30 sm:rounded-2xl shadow-[0_0_50px_rgba(224,147,122,0.15)] my-auto flex flex-col sm:max-h-[90vh]">
            {previousCalculator && (
              <button
                type="button"
                onClick={handleReturnToPreviousCalculator}
                className="absolute top-4 sm:top-6 left-4 sm:left-6 z-20 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#1a1a1a]/90 px-3 sm:px-3.5 text-xs sm:text-sm font-medium text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[#e0937a]" />
                <span>Zurück</span>
              </button>
            )}
            <button onClick={handleCloseModal} className="absolute top-4 sm:top-6 right-4 sm:right-6 text-gray-400 hover:text-[#e0937a] hover:rotate-90 transition-all z-20 bg-black/50 sm:bg-transparent p-2 sm:p-0 rounded-full sm:rounded-none">
              <X className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>
            <div className="p-5 sm:p-8 md:p-12 overflow-y-auto custom-scrollbar h-full">
              {!isSuccess ? (
                <form onSubmit={handleSubmit} className="space-y-8 sm:space-y-12 pb-10 sm:pb-0">
                  <div className="text-center border-b border-white/10 pb-8 sm:pb-10 pt-4 sm:pt-0">
                    <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 mx-auto object-contain mb-4 sm:mb-6 drop-shadow-[0_0_15px_rgba(224,147,122,0.3)]" />
                    <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Mentoring-Audit</h2>
                    <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold font-serif-elegant text-[#efe7dd] mb-3 sm:mb-4">Der Status Quo</h3>
                    <p className="text-gray-400 font-light text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                      Finanzielle Autonomie beginnt mit radikaler Ehrlichkeit. Dieser Fragebogen dient als Fundament unserer strategischen Zusammenarbeit. Bitte fülle die Felder offen und detailliert aus.
                    </p>
                  </div>
                  
                  <div className="space-y-6 sm:space-y-8 bg-[#1a1a1a] p-5 sm:p-8 rounded-xl border border-white/5">
                    <h4 className="text-lg sm:text-xl font-bold text-[#e0937a] border-b border-[#e0937a]/20 pb-2 sm:pb-3">I. Dein Status Quo</h4>
                    <div className="space-y-6">
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5 sm:mb-2">1. Alter & aktuelle berufliche Situation</label>
                        <input type="text" name="1_alter_beruf" placeholder="z. B. 30, Industriemechaniker / Angestellter" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#efe7dd] focus:outline-none focus:border-[#e0937a] focus:shadow-[inset_0_0_10px_rgba(224,147,122,0.1)] transition-all" />
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-2 sm:mb-3">2. Wo stehst du beim Thema Investieren gerade?</label>
                        <div className="flex flex-col gap-3 mt-1">
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="2_stand_investieren" value="Noch komplett am Anfang (kein Depot)" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Noch komplett am Anfang (kein Depot)</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="2_stand_investieren" value="Erste ETFs oder Aktien laufen, aber ohne klares System" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Erste ETFs oder Aktien laufen, aber ohne klares System</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="2_stand_investieren" value="Depot vorhanden, ich möchte Struktur & Strategie optimieren" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Depot vorhanden, ich möchte Struktur & Strategie optimieren</span>
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-2 sm:mb-3">3. Welche monatliche Sparrate ist für dich aktuell realistisch?</label>
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-6 mt-1">
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="3_sparrate" value="Unter 200 €" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Unter 200 €</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="3_sparrate" value="200 – 500 €" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">200 – 500 €</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="3_sparrate" value="500 – 1.000 €" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">500 – 1.000 €</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="3_sparrate" value="Über 1.000 €" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Über 1.000 €</span>
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5 sm:mb-2">4. Was ist gerade deine größte Hürde oder dein wichtigstes Ziel?</label>
                        <textarea name="4_huerde_oder_ziel" rows={3} placeholder="Kurz in 2–3 Sätzen: Was bremst dich aktuell oder wo willst du hin?" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#efe7dd] focus:outline-none focus:border-[#e0937a] focus:shadow-[inset_0_0_10px_rgba(224,147,122,0.1)] transition-all"></textarea>
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-2 sm:mb-3">5. Wann möchtest du das Thema aktiv angehen?</label>
                        <div className="flex flex-col gap-3 mt-1">
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="5_zeitrahmen" value="Sofort / in den nächsten 4 Wochen" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Sofort / in den nächsten 4 Wochen</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="5_zeitrahmen" value="In den nächsten 2–3 Monaten" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">In den nächsten 2–3 Monaten</span>
                          </label>
                          <label className="flex items-center gap-2.5 cursor-pointer group">
                            <input type="radio" name="5_zeitrahmen" value="Ich informiere mich erst mal unverbindlich" required className="accent-[#e0937a] w-4 h-4 flex-shrink-0" />
                            <span className="text-sm sm:text-base text-gray-400 group-hover:text-[#efe7dd]">Ich informiere mich erst mal unverbindlich</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6 sm:space-y-8 bg-gradient-to-br from-[#1a1a1a] to-[#111] p-5 sm:p-8 rounded-xl border border-[#e0937a]/30">
                    <h4 className="text-lg sm:text-xl font-bold text-[#e0937a] border-b border-[#e0937a]/20 pb-2 sm:pb-3">II. Kontaktdaten</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                      <div className="md:col-span-2">
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5 sm:mb-2">Vor- und Nachname</label>
                        <input type="text" name="name" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#efe7dd] focus:outline-none focus:border-[#e0937a] focus:shadow-[inset_0_0_10px_rgba(224,147,122,0.1)] transition-all" />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5 sm:mb-2">E-Mail-Adresse</label>
                        <input type="email" name="email" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#efe7dd] focus:outline-none focus:border-[#e0937a] focus:shadow-[inset_0_0_10px_rgba(224,147,122,0.1)] transition-all" />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-300 mb-1.5 sm:mb-2">Telefonnummer (Für Rückruf)</label>
                        <input type="tel" name="phone" required className="w-full bg-[#111] border border-white/10 rounded-sm px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#efe7dd] focus:outline-none focus:border-[#e0937a] focus:shadow-[inset_0_0_10px_rgba(224,147,122,0.1)] transition-all" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-5 sm:p-6 rounded-xl border border-white/5 mt-6 sm:mt-8">
                    <label className="flex items-start gap-3 sm:gap-4 cursor-pointer group">
                      <input
                        type="checkbox"
                        name="datenschutz_akzeptiert"
                        required
                        checked={auditConsent}
                        onChange={(e) => setAuditConsent(e.target.checked)}
                        className="mt-0.5 sm:mt-1 w-4 h-4 sm:w-5 sm:h-5 accent-[#e0937a] flex-shrink-0 cursor-pointer"
                      />
                      <span className="text-xs sm:text-sm text-gray-300 font-light leading-relaxed">
                        Ich habe die{" "}
                        <a href="#datenschutz" onClick={() => { saveScrollBeforeLegal(); handleCloseModalCompletely(); }} className="text-[#e0937a] hover:underline transition-all">Datenschutzerklärung</a>{" "}
                        zur Kenntnis genommen und stimme zu, dass meine Angaben zur Kontaktaufnahme und für Rückfragen dauerhaft gespeichert werden.
                      </span>
                    </label>
                  </div>
                  
                  <div className="pt-6 sm:pt-8 flex justify-center">
                    <button
                      type="submit"
                      disabled={isSubmitting || !auditConsent}
                      className={`group flex items-center justify-center gap-2 sm:gap-3 font-bold px-6 sm:px-12 py-4 sm:py-5 rounded-sm transition-all duration-300 w-full sm:w-auto text-sm sm:text-base ${
                        isSubmitting || !auditConsent
                          ? "bg-gray-700 text-gray-400 cursor-not-allowed opacity-70"
                          : "bg-[#e0937a] text-[#1a1a1a] hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)]"
                      }`}
                    >
                      {isSubmitting ? (
                        <><Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /> Audit wird übermittelt...</>
                      ) : (
                        <><Send className="w-5 h-5 sm:w-6 sm:h-6" /> Audit absenden & Erstgespräch anfragen</>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-center py-16 sm:py-20 flex flex-col items-center">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 bg-[#e0937a]/20 rounded-full flex items-center justify-center mb-6 sm:mb-8">
                    <Check className="w-10 h-10 sm:w-12 sm:h-12 text-[#e0937a]" />
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-bold font-serif-elegant text-[#efe7dd] mb-3 sm:mb-4">
                    Audit erfolgreich übermittelt.
                  </h3>
                  <p className="text-gray-400 font-light text-sm sm:text-base max-w-md mx-auto leading-relaxed">
                    Ich habe deine Daten erhalten und melde mich in Kürze bei dir.
                  </p>
                  <button
                    onClick={handleCloseModal}
                    className="mt-8 sm:mt-10 bg-[#e0937a] text-[#1a1a1a] font-bold px-8 sm:px-10 py-3.5 sm:py-4 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)] transition-all duration-300 text-sm sm:text-base"
                  >
                    Schließen
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
}
