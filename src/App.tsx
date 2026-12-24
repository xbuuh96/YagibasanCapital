import React, { useState, useEffect, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";
import WealthRankTool from "./WealthRankTool";
import BruttoNettoRechnerModal from "./BruttoNettoRechnerModal";
import BudgetRechnerModal from "./BudgetRechnerModal";
import EtfZinseszinsModal from "./EtfZinseszinsModal";
import FreiheitsRechnerModal from "./FreiheitsRechnerModal";
import GenerationenRechnerModal from "./GenerationenRechnerModal";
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
  Lock,
  ExternalLink,
  Heart,
  TrendingUp,
  Brain,
  Shield,
  LineChart,
  CalendarDays,
  MessageCircle,
  Check,
  X,
  Clock,
  Target,
  ShieldCheck,
  Settings,
  UserCheck,
  TrendingDown,
  Send,
  Loader2,
  MapPin,
  Phone,
  Menu,
} from "lucide-react";

function Impressum() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#1a1a1a] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#1a1a1a]">
      <nav className="flex items-center justify-between px-5 sm:px-6 py-4 md:px-12 lg:px-24 bg-[#1a1a1a]/80 backdrop-blur-xl sticky top-0 z-[100] border-b border-white/5 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]">
        <a href="#" className="flex items-center hover:scale-105 transition-transform">
          <img
            src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png"
            alt="Yagibasan Capital Logo"
            className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.2)]"
          />
        </a>
        <div>
          <a href="#" className="text-xs sm:text-sm font-bold text-[#1a1a1a] bg-[#e0937a] px-4 py-2.5 sm:px-6 sm:py-3 rounded-sm hover:bg-[#efe7dd] hover:shadow-[0_0_20px_rgba(224,147,122,0.4)] transition-all duration-300">
            Zurück zur Startseite
          </a>
        </div>
      </nav>

      <section className="py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 max-w-4xl mx-auto relative">
        <div className="absolute top-0 right-0 w-64 h-64 sm:w-96 sm:h-96 bg-[#e0937a] rounded-full blur-[200px] sm:blur-[250px] opacity-10 pointer-events-none"></div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif-elegant mb-10 sm:mb-16 text-[#e0937a] drop-shadow-[0_0_15px_rgba(224,147,122,0.2)]">
          Impressum
        </h1>
        <div className="space-y-10 sm:space-y-12 text-gray-300 font-light leading-relaxed relative z-10 text-sm sm:text-base">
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
              <span className="text-gray-500 text-xs sm:text-sm">
                (Ausdrücklich ausgeschlossen sind jegliche erlaubnispflichtige Tätigkeiten, insbesondere die Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG und der GewO §34 f/h.)
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Datenschutz() {
  const datenschutzHTML = `<h1>Datenschutzerklärung</h1>

<h2>1. Datenschutz auf einen Blick</h2>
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
E-Mail: office@yagibasan-capital.de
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

<h3>Cookies & Einwilligungsverwaltung</h3>
<p>Unsere Website verwendet Cookies sowie lokale Speicherfunktionen Ihres Browsers (insbesondere localStorage), um grundlegende Funktionen bereitzustellen und Ihre Datenschutzeinstellungen zu sichern. Technisch notwendige Cookies und Speicherungen (wie die Speicherung Ihrer gewählten Cookie-Präferenzen) sind für den sicheren und fehlerfreien Betrieb der Website erforderlich und erfolgen auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Optionale Kategorien (funktionale Komfortfunktionen sowie Marketing- oder externe Inhalte) werden ausschließlich nach Ihrer ausdrücklichen Einwilligung gemäß Art. 6 Abs. 1 lit. a DSGVO aktiviert. Sie können Ihre Auswahl jederzeit über den Punkt „Cookie-Einstellungen“ im Footer unserer Website anpassen oder eine erteilte Einwilligung mit Wirkung für die Zukunft widerrufen.</p>

<h2>4. Formulare und Newsletter</h2>
<h3>Mentoring-Audit (Formspree)</h3>
<p>Für die Abwicklung unseres Erstgespräch-Audits nutzen wir den Dienst Formspree (Formspree Inc., San Francisco, CA, USA). Wenn Sie das Formular ausfüllen, werden Ihre Eingaben über die Server von Formspree an unsere E-Mail-Adresse (gehostet bei IONOS) weitergeleitet. Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO (Anbahnung eines Vertrages).</p>

<h3>Budgetplaner (Brevo)</h3>
<p>Die Anfragen für unseren kostenlosen Budgetplaner verarbeiten wir über den Dienst Brevo (Sendinblue GmbH, Köpenicker Straße 126, 10179 Berlin, Deutschland). Wenn Sie Ihre E-Mail-Adresse zur Anforderung des Budgetplaners eintragen, wird diese auf den Servern von Brevo innerhalb der Europäischen Union gespeichert. Die Bestätigung erfolgt im Double-Opt-In-Verfahren, um sicherzustellen, dass Sie tatsächlich der Inhaber der angegebenen E-Mail-Adresse sind. Ihre Daten werden genutzt, um Ihnen den angeforderten Budgetplaner sowie dazugehörige Folge-E-Mails zuzusenden. Die Datenverarbeitung erfolgt auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie können diese Einwilligung jederzeit widerrufen, indem Sie sich über den Abmeldelink in jeder E-Mail abmelden.</p>

<h3>Newsletter (Brevo)</h3>
<p>Für den Versand und die Verwaltung unseres Newsletters nutzen wir den Dienst Brevo (Sendinblue GmbH, Köpenicker Straße 126, 10179 Berlin, Deutschland). Wenn Sie sich für unseren Newsletter eintragen, wird Ihre E-Mail-Adresse auf den Servern von Brevo innerhalb der Europäischen Union gespeichert. Die Anmeldung erfolgt im Double-Opt-In-Verfahren, um sicherzustellen, dass Sie tatsächlich der Inhaber der angegebenen E-Mail-Adresse sind. Die Datenverarbeitung erfolgt auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie können diese Einwilligung jederzeit widerrufen, indem Sie den Newsletter über den Abmeldelink in jeder E-Mail abbestellen.</p>

<h2>5. eCommerce und Zahlungsanbieter</h2>
<h3>Stripe</h3>
<p>Wenn Sie unsere Premium-Mitgliedschaft abschließen, bieten wir die Zahlung via Stripe an. Anbieter ist die Stripe Payments Europe, Ltd., 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, Irland. Stripe verarbeitet Ihre Zahlungsdaten (z. B. Kreditkarteninformationen) eigenverantwortlich zur Zahlungsabwicklung. Die Übermittlung Ihrer Daten an Stripe erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung).</p>`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#1a1a1a] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#1a1a1a]">
      <nav className="flex items-center justify-between px-5 sm:px-6 py-4 md:px-12 lg:px-24 bg-[#1a1a1a]/80 backdrop-blur-xl sticky top-0 z-[100] border-b border-white/5 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]">
        <a href="#" className="flex items-center hover:scale-105 transition-transform">
          <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.2)]" />
        </a>
        <div>
          <a href="#" className="text-xs sm:text-sm font-bold text-[#1a1a1a] bg-[#e0937a] px-4 py-2.5 sm:px-6 sm:py-3 rounded-sm hover:bg-[#efe7dd] hover:shadow-[0_0_20px_rgba(224,147,122,0.4)] transition-all duration-300">
            Zurück zur Startseite
          </a>
        </div>
      </nav>

      <section className="py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 max-w-4xl mx-auto relative">
        <style dangerouslySetInnerHTML={{ __html: `
          .datenschutz-content h1 { font-family: 'Playfair Display', serif; font-size: 2rem; color: #e0937a; margin-bottom: 2rem; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; }
          @media (min-width: 768px) { .datenschutz-content h1 { font-size: 2.5rem; margin-bottom: 2.5rem; } }
          .datenschutz-content h2 { font-size: 1.25rem; color: #efe7dd; margin-top: 2.5rem; margin-bottom: 1.25rem; border-bottom: 1px solid rgba(224,147,122,0.2); padding-bottom: 0.5rem; font-weight: 600; }
          @media (min-width: 768px) { .datenschutz-content h2 { font-size: 1.5rem; margin-top: 3rem; margin-bottom: 1.5rem; } }
          .datenschutz-content h3 { font-size: 1.125rem; color: #e0937a; margin-top: 1.75rem; margin-bottom: 1rem; font-weight: 500; }
          @media (min-width: 768px) { .datenschutz-content h3 { font-size: 1.25rem; margin-top: 2rem; } }
          .datenschutz-content h4 { font-size: 1rem; color: #efe7dd; margin-top: 1.25rem; margin-bottom: 0.75rem; font-weight: 500; }
          @media (min-width: 768px) { .datenschutz-content h4 { font-size: 1.125rem; margin-top: 1.5rem; } }
          .datenschutz-content p { color: #d1d5db; font-weight: 300; line-height: 1.6; margin-bottom: 1.25rem; font-size: 0.875rem; }
          @media (min-width: 768px) { .datenschutz-content p { line-height: 1.8; margin-bottom: 1.5rem; font-size: 1rem; } }
          .datenschutz-content a { color: #e0937a; text-decoration: none; transition: all 0.3s ease; word-break: break-all; }
          .datenschutz-content a:hover { text-decoration: underline; color: #efe7dd; }
          .datenschutz-content ul { list-style-type: disc; padding-left: 1.25rem; color: #d1d5db; font-weight: 300; margin-bottom: 1.25rem; line-height: 1.6; font-size: 0.875rem; }
          @media (min-width: 768px) { .datenschutz-content ul { padding-left: 1.5rem; margin-bottom: 1.5rem; line-height: 1.8; font-size: 1rem; } }
          .datenschutz-content li { margin-bottom: 0.5rem; }
          .datenschutz-content strong { color: #efe7dd; font-weight: 500; }
        ` }} />
        <div className="absolute top-0 right-0 w-64 h-64 sm:w-96 sm:h-96 bg-[#e0937a] rounded-full blur-[200px] sm:blur-[250px] opacity-10 pointer-events-none"></div>
        <div className="datenschutz-content relative z-10" dangerouslySetInnerHTML={{ __html: datenschutzHTML }} />
      </section>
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
  
  const [isYearly, setIsYearly] = useState(false);
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRechnerHoverOpen, setIsRechnerHoverOpen] = useState(false);
  const [isRechnerClickOpen, setIsRechnerClickOpen] = useState(false);
  const isRechnerDropdownOpen = isRechnerHoverOpen || isRechnerClickOpen;
  const [isMobileRechnerOpen, setIsMobileRechnerOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const menuRef = useRef<HTMLDivElement>(null);
  const rechnerDropdownRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const LEGAL_RETURN_SCROLL_KEY = "yc_legal_return_scroll_y";
  const savedScrollYRef = useRef<number | null>(null);
  const prevPathRef = useRef<string>(window.location.hash);
  const pendingRestoreScrollRef = useRef<number | null>(null);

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
    const htmlEl = document.documentElement;
    const prevBehavior = htmlEl.style.scrollBehavior;
    htmlEl.style.scrollBehavior = "auto";
    window.scrollTo(0, Math.max(0, Math.round(top)));
    window.requestAnimationFrame(() => {
      htmlEl.style.scrollBehavior = prevBehavior;
    });
  };

  const menuItems = [
    { label: "Meine Geschichte", href: "#about" },
    { label: "Mein Depot-Einblick", href: "#depot" },
    { label: "Inflation vs. Investieren", href: "#rechner" },
    { label: "1:1 Mentoring", href: "#mentoring" },
    { label: "Pakete & Preise", href: "#pakete" },
    { label: "Newsletter", href: "#newsletter" },
    { label: "Budgetplaner", href: "#budgetplaner" },
    { label: "FAQ", href: "#faq" },
  ];

  const COOKIE_CONSENT_KEY = "yc_cookie_consent_v1";
  const [showCookieBanner, setShowCookieBanner] = useState(false);
  const [showCookieSettings, setShowCookieSettings] = useState(false);
  const [cookiePreferences, setCookiePreferences] = useState({
    necessary: true,
    functional: false,
    marketing: false,
  });

  // Pricing Mobile Slider Logic
  const pricingScrollRef = useRef<HTMLDivElement>(null);
  const [activeCardIndex, setActiveCardIndex] = useState(1); // 0=Starter, 1=Premium, 2=InnerCircle

  useEffect(() => {
    // Initialer lautloser Scroll zur Mitte (Premium-Karte) auf mobilen Geräten
    const timer = setTimeout(() => {
      if (pricingScrollRef.current && window.innerWidth < 768) {
        const container = pricingScrollRef.current;
        container.scrollLeft = (container.scrollWidth - container.clientWidth) / 2;
      }
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  const handlePricingScroll = () => {
    if (!pricingScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = pricingScrollRef.current;
    const maxScroll = scrollWidth - clientWidth;
    
    if (maxScroll <= 0) return; // Auf Desktop abbrechen
    
    const scrollPercentage = scrollLeft / maxScroll;
    if (scrollPercentage < 0.3) {
      setActiveCardIndex(0); // Starter
    } else if (scrollPercentage > 0.7) {
      setActiveCardIndex(2); // Mentoring
    } else {
      setActiveCardIndex(1); // Premium (Mitte)
    }
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const updateScrollProgress = () => {
      if (currentPath === "#impressum" || currentPath === "#datenschutz") {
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
    const sectionIds = menuItems.flatMap((item) => {
      const id = item.href.replace(/^#/, "");
      return id === "rechner" ? ["rechner", "rechner-hub"] : [id];
    });
    const updateActiveSection = () => {
      if (currentPath === "#impressum" || currentPath === "#datenschutz") return;
      const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
      const triggerY = navHeight + 24;
      let currentActive = "";

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY && rect.bottom > triggerY) {
          currentActive = `#${id}`;
          break;
        }
      }

      if (!currentActive) {
        for (const id of sectionIds) {
          const el = document.getElementById(id);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= triggerY) {
            currentActive = `#${id}`;
          }
        }
      }

      setActiveSection(currentActive);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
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
    if (!isRechnerDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        rechnerDropdownRef.current &&
        !rechnerDropdownRef.current.contains(event.target as Node)
      ) {
        setIsRechnerHoverOpen(false);
        setIsRechnerClickOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsRechnerHoverOpen(false);
        setIsRechnerClickOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isRechnerDropdownOpen]);

  useEffect(() => {
    const onHashChange = () => {
      const nextHash = window.location.hash;
      const prevHash = prevPathRef.current;
      const wasLegal = prevHash === "#impressum" || prevHash === "#datenschutz";
      const isNextLegal = nextHash === "#impressum" || nextHash === "#datenschutz";
      const isNextHome = nextHash === "" || nextHash === "#";

      // Scroll-Position vor dem Wechsel auf Impressum/Datenschutz sichern
      if (!wasLegal && isNextLegal) {
        if (savedScrollYRef.current === null) {
          saveScrollBeforeLegal();
        }
        instantScrollTo(0);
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

  // Gespeicherte Scroll-Position sofort nach dem Rendern der Hauptansicht wiederherstellen
  useEffect(() => {
    if (currentPath === "#impressum" || currentPath === "#datenschutz") return;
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
    setIsMenuOpen(false);
    setActiveSection(href);
    const targetId = href.replace(/^#/, "");
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    const navHeight = navRef.current ? navRef.current.getBoundingClientRect().height : 0;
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
    setIsPremiumModalOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
    setIsMenuOpen(false);
    setIsRechnerHoverOpen(false);
    setIsRechnerClickOpen(false);
    setIsMobileRechnerOpen(false);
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
  const handleOpenPremiumModal = (e: any) => {
    e.preventDefault();
    setPreviousCalculator(null);
    setIsPremiumModalOpen(true);
    document.body.style.overflow = "hidden";
  };
  const handleClosePremiumModal = () => {
    if (previousCalculator) {
      handleReturnToPreviousCalculator();
      return;
    }
    setIsPremiumModalOpen(false);
    setPreviousCalculator(null);
    document.body.style.overflow = "auto";
  };

  useEffect(() => {
    if (!isModalOpen && !isPremiumModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (isModalOpen) {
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
      } else if (isPremiumModalOpen) {
        if (previousCalculator) {
          const target = previousCalculator;
          setIsPremiumModalOpen(false);
          setPreviousCalculator(null);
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
          setIsPremiumModalOpen(false);
          setPreviousCalculator(null);
          document.body.style.overflow = "auto";
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [isModalOpen, isPremiumModalOpen, previousCalculator]);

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
    return { pct: 100, label: "Echtes Geld", color: "#efe7dd" };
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
    { question: "Was genau beinhaltet die Premium Mitgliedschaft?", answer: "Du siehst exakt, welche Einzelaktien ich wann kaufe, erhältst Einblick in meinen monatlichen Dividendenkalender und bekommst tiefergehende Strategie-Updates zu meinen Entscheidungen." },
    { question: "Wie viel Startkapital brauche ich?", answer: "Vermögensaufbau funktioniert auch mit kleinen Beträgen. Du kannst bereits ab 25€ oder 50€ im Monat einen Sparplan einrichten. Wichtig ist nur, dass du anfängst." },
    { question: "Für wen ist das 1:1 Mentoring gedacht?", answer: "Für alle, die keine Zeit für Trial-and-Error haben. Wenn du eine Abkürzung suchst, um dein Fundament fehlerfrei aufzustellen und eine maßgeschneiderte Strategie für deinen Alltag brauchst." },
    { question: "Gibt es eine Mindestlaufzeit für Premium?", answer: "Nein. Du kannst die Premium-Mitgliedschaft ganz flexibel testen und sie ist jederzeit monatlich kündbar. Keine versteckten Fallen." },
    { question: "Welche Märkte und Assets handelst du?", answer: "Mein Kernfundament (Core) besteht aus weltweiten ETFs. Dazu kommen als Satelliten ausgewählte Einzelaktien (Fokus auf starke Cashflows & Dividenden) sowie ein kleiner Teil Bitcoin/Krypto." },
    { question: "Wie läuft das Erstgespräch ab?", answer: "Völlig entspannt und kostenlos. Wir lernen uns kurz kennen, schauen wo du aktuell stehst und prüfen, ob mein Mentoring für deine aktuelle Situation überhaupt Sinn macht." }
  ];

  if (currentPath === "#impressum") return <Impressum />;
  if (currentPath === "#datenschutz") return <Datenschutz />;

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

      {/* NAVBAR */}
      <nav ref={navRef} className={`sticky top-0 z-[100] flex items-center justify-between px-5 sm:px-6 md:px-12 lg:px-24 bg-[#1a1a1a]/90 backdrop-blur-xl border-b border-white/5 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)] transition-all duration-500 ${isScrolled ? 'py-2 md:py-3' : 'py-4 md:py-5'}`}>
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 w-full h-[2px] bg-white/5 pointer-events-none"
        >
          <div
            className="h-full w-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] shadow-[0_0_8px_rgba(224,147,122,0.45)] will-change-transform"
            style={{ transform: `scaleX(${scrollProgress})`, transformOrigin: "left" }}
          />
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <a href="#" className="flex items-center hover:scale-105 transition-transform">
            <img
              src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png"
              alt="Yagibasan Capital Logo"
              className={`object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.2)] transition-all duration-500 ${isScrolled ? 'w-10 h-10 sm:w-12 sm:h-12 md:w-16 md:h-16' : 'w-14 h-14 sm:w-20 sm:h-20 md:w-24 md:h-24'}`}
            />
          </a>
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-haspopup="true"
              aria-label="Navigationsmenü öffnen"
              className={`flex items-center gap-1.5 sm:gap-2 font-semibold text-[#efe7dd] bg-[#111111]/70 border border-[#e0937a]/40 rounded-sm hover:border-[#e0937a] hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition-all duration-300 cursor-pointer ${isScrolled ? 'text-[10px] sm:text-xs px-2.5 sm:px-3.5 py-1.5 sm:py-2' : 'text-xs sm:text-sm px-3 sm:px-4 py-2 sm:py-2.5'}`}
            >
              {isMenuOpen ? (
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#e0937a]" />
              ) : (
                <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#e0937a]" />
              )}
              <span>Menü</span>
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2.5 w-60 sm:w-64 bg-[#111111]/95 backdrop-blur-xl border border-[#e0937a]/40 rounded-lg shadow-[0_20px_50px_rgba(0,0,0,0.85),0_0_25px_rgba(224,147,122,0.15)] py-2 z-[120] overflow-hidden"
              >
                <div className="border-b border-[#e0937a]/20">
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
                    <div className="bg-[#0a0a0a]/90 border-t border-[#e0937a]/20 py-1">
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
                          ? "text-[#e0937a] bg-[#e0937a]/10 border-l-2 border-[#e0937a] font-semibold"
                          : "text-[#efe7dd] border-l-2 border-transparent hover:text-[#e0937a] hover:bg-[#e0937a]/10 font-medium"
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-colors duration-200 ${
                          isActive ? "text-[#e0937a]" : "text-gray-500"
                        }`}
                      />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
          <div
            ref={rechnerDropdownRef}
            className="hidden lg:block relative"
            onMouseEnter={() => setIsRechnerHoverOpen(true)}
            onMouseLeave={() => setIsRechnerHoverOpen(false)}
          >
            <button
              type="button"
              onClick={() => {
                if (isRechnerClickOpen) {
                  setIsRechnerClickOpen(false);
                  setIsRechnerHoverOpen(false);
                } else {
                  setIsRechnerClickOpen(true);
                }
              }}
              aria-expanded={isRechnerDropdownOpen}
              aria-haspopup="true"
              className={`inline-flex items-center gap-2 font-semibold text-[#efe7dd] bg-[#111111]/70 border rounded-sm hover:border-[#e0937a] hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition-all duration-300 cursor-pointer ${
                isRechnerDropdownOpen
                  ? "border-[#e0937a] text-[#e0937a] bg-[#e0937a]/10"
                  : "border-[#e0937a]/40"
              } ${isScrolled ? "text-xs px-3.5 py-2" : "text-sm px-4 py-2.5"}`}
            >
              <Calculator className="w-4 h-4 text-[#e0937a]" />
              <span>Rechner</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#e0937a] transition-transform duration-200 ${
                  isRechnerDropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isRechnerDropdownOpen && (
              <div className="absolute left-0 top-full pt-2.5 z-[120]">
                <div
                  role="menu"
                  aria-label="Rechner auswählen"
                  className="w-72 bg-[#111111]/95 backdrop-blur-xl border border-[#e0937a]/40 rounded-lg shadow-[0_20px_50px_rgba(0,0,0,0.85),0_0_25px_rgba(224,147,122,0.15)] py-1.5 overflow-hidden"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenBruttoNetto}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] border-b border-[#e0937a]/15 hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Wallet className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Brutto-Netto-Rechner</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenBudgetRechner}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] border-b border-[#e0937a]/15 hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <PieChart className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Budget-Rechner</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenEtfRechner}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] border-b border-[#e0937a]/15 hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <LineChart className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Zinseszins-Rechner</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenFreiheitsRechner}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] border-b border-[#e0937a]/15 hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Compass className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Freiheits-Rechner</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenWealthRank}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] border-b border-[#e0937a]/15 hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <BarChart className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Vermögens-Check</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenGenerationenRechner}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[#efe7dd] hover:bg-[#e0937a]/15 hover:text-[#e0937a] transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <TrendingUp className="w-4 h-4 shrink-0 text-[#e0937a]" />
                      <span>Generationen-Rechner</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#e0937a]/80" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <a href="#" onClick={handleOpenModal} className={`inline-flex min-h-[44px] items-center justify-center font-bold text-[#1a1a1a] bg-[#e0937a] rounded-sm hover:bg-[#efe7dd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(224,147,122,0.6)] transition-all duration-300 text-center leading-tight ${isScrolled ? 'text-[9px] sm:text-xs px-2 sm:px-5 py-1.5 sm:py-2' : 'text-[10px] sm:text-sm px-2.5 sm:px-8 py-2 sm:py-3.5'}`}>
            <span className="hidden sm:inline">Kostenloses Erstgespräch</span>
            <span className="sm:hidden">Kostenloses<br/>Erstgespräch</span>
          </a>
          <a href="#premium" className={`inline-flex min-h-[44px] items-center justify-center font-bold text-[#e0937a] border border-[#e0937a]/50 rounded-sm hover:border-[#e0937a] hover:bg-[#e0937a]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(224,147,122,0.2)] transition-all duration-300 text-center leading-tight ${isScrolled ? 'text-[9px] sm:text-xs px-2 sm:px-4 py-1.5 sm:py-2' : 'text-[10px] sm:text-sm px-2.5 sm:px-6 py-2 sm:py-3.5'}`}>
            <span className="hidden sm:inline">Premium Mitglied werden</span>
            <span className="sm:hidden">Premium<br/>Mitglied werden</span>
          </a>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="relative px-5 sm:px-6 py-16 overflow-hidden md:py-24 md:px-12 lg:px-24">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] sm:w-[700px] h-[400px] sm:h-[700px] bg-[#e0937a] rounded-full blur-[150px] sm:blur-[250px] opacity-10 pointer-events-none"></div>

        <div className="relative z-10 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-10 sm:gap-12 lg:gap-24">
          <div className="w-full md:w-1/2 flex flex-col items-start text-left">
            <div className="flex flex-col items-center mx-auto md:mx-0 mb-8 sm:mb-12 mt-4">
              <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-48 sm:w-64 md:w-72 h-auto mb-4 sm:mb-6 object-contain drop-shadow-[0_10px_20px_rgba(224,147,122,0.15)]" />
              <p className="text-[#e0937a] text-[10px] sm:text-xs md:text-sm font-bold tracking-[0.3em] sm:tracking-[0.4em] uppercase drop-shadow-[0_0_8px_rgba(224,147,122,0.4)] text-center">
                Werte für Generationen
              </p>
            </div>
            
            <h1 className="mb-10 sm:mb-14 leading-[1.1]">
              <span className="sr-only">Yagibasan Capital – Finanzielle Bildung &amp; 1:1 Mentoring: </span>
              <span className="block text-[#efe7dd] font-extrabold text-3xl sm:text-4xl md:text-5xl lg:text-6xl tracking-tight mb-2 uppercase">Über Geld spricht man nicht?</span>
              <span className="block text-[#e0937a] font-serif-elegant italic text-4xl sm:text-5xl md:text-6xl lg:text-7xl mt-6 sm:mt-8 drop-shadow-[0_0_15px_rgba(224,147,122,0.3)]">Über Geld spricht man!</span>
            </h1>
            
            <div className="border-l-4 border-[#e0937a] pl-5 sm:pl-6 py-3 sm:py-4 mb-8 sm:mb-10 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.3)]">
              <p className="text-xl sm:text-2xl md:text-3xl font-semibold text-[#efe7dd] tracking-wide">Schön, dass du hier bist.</p>
              <p className="text-base sm:text-lg md:text-xl font-medium text-[#e0937a] mt-2">Willkommen bei Yagibasan Capital.</p>
            </div>
            
            <p className="text-sm sm:text-base md:text-lg text-gray-300 mb-8 sm:mb-10 leading-relaxed max-w-lg font-light">
              Jeder fängt mal an – ganz egal, ob du neu in der Finanzwelt bist oder dein Depot bereits läuft, hier bist du genau richtig. Lass uns das Thema Finanzen gemeinsam, ehrlich und vor allem transparent angehen.<br /><br />
              Ich dokumentiere hier offen meinen eigenen Weg in die finanzielle Unabhängigkeit. Komm gerne mit.
            </p>
            
            <div className="flex flex-col w-full sm:flex-row gap-4 sm:gap-5">
              <a href="#about" className="flex items-center justify-center gap-2 bg-[#e0937a] text-[#1a1a1a] font-bold px-6 py-3.5 sm:px-8 sm:py-4 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)] transition-all duration-300">Meine Geschichte</a>
              <a href="#depot" className="flex items-center justify-center gap-2 border-2 border-[#e0937a] text-[#e0937a] font-bold px-6 py-3.5 sm:px-8 sm:py-4 rounded-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(224,147,122,0.4)] transition-all duration-300">Mein Depot-Einblick</a>
            </div>
          </div>
          
          <div className="w-full md:w-1/2 relative flex justify-center md:justify-end mt-12 md:mt-0">
            <div className="absolute inset-0 bg-[#e0937a] blur-[60px] sm:blur-[100px] opacity-25 rounded-full scale-75 pointer-events-none"></div>
            <div className="relative w-full max-w-[260px] sm:max-w-md aspect-[3/4] rounded-t-[10rem] border border-white/5 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col items-center justify-center bg-[#1a1a1a] group hover:shadow-[0_0_50px_rgba(224,147,122,0.3)] transition-all duration-500 cursor-pointer">
              <img src="/IMG-20260516-WA0035.jpg" alt="Burak Yagibasan" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
            </div>
          </div>
        </div>
      </section>

      {/* QUOTE 1 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Wer heute im Schatten sitzt, hat vor langer Zeit einen Baum gepflanzt.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— Warren Buffett</span>
        </p>
      </div>

      {/* ABOUT ME */}
      <section id="about" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative bg-[#111] py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,rgba(224,147,122,0.12)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto flex flex-col lg:flex-row gap-12 sm:gap-16 lg:gap-24">
          <div className="w-full lg:w-5/12">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-4 sm:mb-6">Der Gründer</h2>
            <h3 className="mb-8 sm:mb-10 leading-[1.3]">
              <span className="block text-[#efe7dd] font-extrabold text-3xl sm:text-4xl md:text-5xl lg:text-6xl mb-4 sm:mb-6 drop-shadow-md">Mein Name ist Burak.</span>
              <span className="block text-[#e0937a] font-serif-elegant italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl drop-shadow-[0_0_12px_rgba(224,147,122,0.3)]">Ich bin der Gründer von Yagibasan Capital.</span>
            </h3>
            <div className="border-l-4 border-[#e0937a] pl-5 sm:pl-6 py-4 sm:py-6 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_30px_-10px_rgba(224,147,122,0.3)] mt-8 sm:mt-12 relative">
              <p className="text-[#efe7dd] font-serif-elegant italic text-lg sm:text-xl leading-relaxed">
                „Ich bin heute nicht hier, um dir zu erzählen, dass ich auf einer Yacht in Dubai sitze. Ich posiere nicht vor geleasten Sportwagen und verspreche keine Krypto-Wunder über Nacht.“
              </p>
            </div>
          </div>
          <div className="w-full lg:w-7/12 space-y-5 sm:space-y-6 text-gray-300 leading-relaxed text-base sm:text-lg font-light pt-2">
            <p>Und ja, ich bin Angestellter - genau wie die meisten, die diese Zeilen lesen. Ich kenne den Wecker am Morgen, die Abzüge auf dem Gehaltszettel und das Gefühl, wie die Inflation deine harte Arbeit jeden Tag ein Stück mehr entwertet.</p>
            <p>Ich war an exakt dem Punkt, an dem du heute vielleicht stehst. Ich habe nach den traditionellen Regeln gespielt: Geh zur Schule, leiste gute Arbeit, spar dein Geld auf dem Tagesgeldkonto. Bis ich gemerkt habe, dass man so auf der Stelle tritt.</p>
            <p>Ich habe mir ohne Erbe und neben meinem Vollzeitjob ein finanzielles Fundament aufgebaut, das mich heute objektiv in die Top 1 % der Selfmade-Investoren meiner Altersklasse in Deutschland bringt. Nicht durch Glück oder riskante Wetten, sondern durch konsequente Entscheidungen, klare Regeln und ein Verständnis dafür, wie Geld langfristig arbeitet.</p>
            <p>Weil mein Weg dorthin am Anfang durch viel „Ausprobieren“ unnötig teuer und nervenaufreibend war, möchte ich meine Erfahrung heute mit dir teilen. Damit du direkt von Beginn an entspannt und richtig an die Sache rangehst.</p>
          </div>
        </div>
      </section>

      {/* 3 SÄULEN */}
      <section className="relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#1a1a1a] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(224,147,122,0.1)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Wie wir vorgehen</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-4 sm:mb-6">Meine 3 Säulen</h3>
            <p className="text-gray-400 font-light text-sm sm:text-base max-w-2xl mx-auto">Vermögensaufbau ist kein Hexenwerk und keine Glückssache. Es ist ein klarer, entspannter Weg, der auf drei einfachen, logischen Schritten basiert.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="bg-[#111] border border-white/5 p-6 sm:p-8 md:p-10 rounded-2xl hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.4)] transition-all duration-500 group">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#e0937a]/10 rounded-full flex items-center justify-center mb-5 sm:mb-6 group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(224,147,122,0.5)] transition-all">
                <Brain className="w-6 h-6 sm:w-7 sm:h-7 text-[#e0937a]" />
              </div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-3 sm:mb-4 text-[#efe7dd]">1. Das Fundament</h4>
              <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Bevor wir investieren, räumen wir auf. Wir filtern unnötige Ausgaben, optimieren dein Budget und bauen ein starkes Mindset auf. Ohne Fundament stürzt das beste Haus ein.</p>
            </div>
            <div className="bg-[#111] border border-white/5 p-6 sm:p-8 md:p-10 rounded-2xl hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.4)] transition-all duration-500 group">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#e0937a]/10 rounded-full flex items-center justify-center mb-5 sm:mb-6 group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(224,147,122,0.5)] transition-all">
                <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-[#e0937a]" />
              </div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-3 sm:mb-4 text-[#efe7dd]">2. Dein Notgroschen</h4>
              <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Wir bauen dir eine Rücklage auf, die dir den Rücken freihält. Dieses Geld sorgt dafür, dass du nachts immer ruhig schlafen kannst – egal was im Alltag passiert.</p>
            </div>
            <div className="bg-[#111] border border-white/5 p-6 sm:p-8 md:p-10 rounded-2xl hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.4)] transition-all duration-500 group">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#e0937a]/10 rounded-full flex items-center justify-center mb-5 sm:mb-6 group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(224,147,122,0.5)] transition-all">
                <TrendingUp className="w-6 h-6 sm:w-7 sm:h-7 text-[#e0937a]" />
              </div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-3 sm:mb-4 text-[#efe7dd]">3. Das Wachstum</h4>
              <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Erst wenn die Basis steht, lassen wir dein Geld für dich arbeiten. Mit weltweiten ETFs als Motor und gezielten Einzelaktien bauen wir langfristig echtes Vermögen auf.</p>
            </div>
          </div>
        </div>
      </section>

      {/* MEINE MISSION */}
      <section className="relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] border-t border-white/5 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(224,147,122,0.1)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto flex flex-col lg:flex-row gap-12 sm:gap-16 items-center">
          <div className="w-full lg:w-5/12">
            <h2 className="text-[#e0937a] text-xs font-bold tracking-[0.2em] uppercase mb-4 drop-shadow-[0_0_8px_rgba(224,147,122,0.3)]">Meine Mission</h2>
            <h3 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold font-serif-elegant mb-6 sm:mb-8 leading-[1.3] text-[#efe7dd]">Mein Ziel ist es, die Aktionärsquote in Deutschland von aktuell ca. 20 % deutlich zu steigern.</h3>
            <div className="border-l-2 border-[#e0937a] pl-5 sm:pl-6 py-2">
              <p className="text-gray-400 font-light leading-relaxed text-base sm:text-lg">Ich möchte dir zeigen, wie du deine Finanzen selbstbewusst in die eigene Hand nimmst. Komplett unabhängig, ehrlich und auf Augenhöhe. Ohne kompliziertes Fachwissen, dafür mit klaren, machbaren Schritten für deinen Alltag.</p>
            </div>
          </div>
          <div className="w-full lg:w-7/12 flex flex-col gap-6 sm:gap-10">
            <div className="flex gap-4 sm:gap-6 items-start group">
              <div className="mt-1 bg-[#1a1a1a] p-3 sm:p-4 rounded-xl border border-white/5 group-hover:border-[#e0937a]/50 transition-colors shadow-[0_5px_15px_rgba(0,0,0,0.5)]">
                <UserCheck className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
              </div>
              <div>
                <h4 className="text-lg sm:text-xl font-bold text-[#efe7dd] mb-1 sm:mb-2 group-hover:text-[#e0937a] transition-colors">Individuelle Strategie</h4>
                <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Wünsche, Ziele und Sicherheitsbedürfnisse sind verschieden. Wir bauen keine Standard-Portfolios, sondern ein Setup, das exakt zu deinem Leben und Einkommen passt.</p>
              </div>
            </div>
            <div className="flex gap-4 sm:gap-6 items-start group">
              <div className="mt-1 bg-[#1a1a1a] p-3 sm:p-4 rounded-xl border border-white/5 group-hover:border-[#e0937a]/50 transition-colors shadow-[0_5px_15px_rgba(0,0,0,0.5)]">
                <ShieldCheck className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
              </div>
              <div>
                <h4 className="text-lg sm:text-xl font-bold text-[#efe7dd] mb-1 sm:mb-2 group-hover:text-[#e0937a] transition-colors">100% Unabhängigkeit</h4>
                <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Keine Provisionen, keine versteckten Gebühren, keine Banken im Hintergrund. Meine Loyalität gilt ausschließlich dir und deinem langfristigen Erfolg.</p>
              </div>
            </div>
            <div className="flex gap-4 sm:gap-6 items-start group">
              <div className="mt-1 bg-[#1a1a1a] p-3 sm:p-4 rounded-xl border border-white/5 group-hover:border-[#e0937a]/50 transition-colors shadow-[0_5px_15px_rgba(0,0,0,0.5)]">
                <Settings className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
              </div>
              <div>
                <h4 className="text-lg sm:text-xl font-bold text-[#efe7dd] mb-1 sm:mb-2 group-hover:text-[#e0937a] transition-colors">Der Komplett-Umbau</h4>
                <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Wir reden nicht nur, wir setzen um. Von der Budget-Optimierung bis zur finalen, fehlerfreien Depot-Einrichtung begleite ich dich durch jeden operativen Schritt.</p>
              </div>
            </div>
            <div className="flex gap-4 sm:gap-6 items-start group">
              <div className="mt-1 bg-[#1a1a1a] p-3 sm:p-4 rounded-xl border border-white/5 group-hover:border-[#e0937a]/50 transition-colors shadow-[0_5px_15px_rgba(0,0,0,0.5)]">
                <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
              </div>
              <div>
                <h4 className="text-lg sm:text-xl font-bold text-[#efe7dd] mb-1 sm:mb-2 group-hover:text-[#e0937a] transition-colors">Direkter Draht</h4>
                <p className="text-gray-400 font-light text-sm sm:text-base leading-relaxed">Bei Fragen oder Unsicherheiten im Markt stehe ich dir zur Seite. Schnelle, ehrliche Antworten – kein anonymes Callcenter, keine Warteschleifen.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ZAHLEN & FAKTEN */}
      <section className="relative py-10 sm:py-12 px-5 sm:px-6 md:px-12 lg:px-24 border-y border-[#e0937a]/20 bg-[#1a1a1a] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#e0937a]/15 via-transparent to-[#e0937a]/15 pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 items-center md:divide-x md:divide-[#e0937a]/20 gap-8 md:gap-0">
          <div className="px-2 md:px-4 flex flex-col justify-center items-center h-full md:pr-8 lg:pr-10">
            <h4 className="text-xl sm:text-2xl md:text-2xl lg:text-3xl xl:text-4xl font-bold font-serif-elegant text-[#e0937a] mb-2 whitespace-nowrap drop-shadow-[0_0_15px_rgba(224,147,122,0.4)] text-center">Einer von euch</h4>
            <p className="text-[9px] sm:text-[10px] md:text-sm text-gray-400 uppercase tracking-widest text-center">Von Arbeitnehmer für Arbeitnehmer</p>
          </div>
          <div className="px-2 md:px-4 flex flex-col justify-center items-center h-full">
            <h4 className="text-2xl sm:text-3xl md:text-4xl xl:text-5xl font-bold font-serif-elegant text-[#e0937a] mb-2 drop-shadow-[0_0_15px_rgba(224,147,122,0.4)] text-center">Top 1%</h4>
            <p className="text-[9px] sm:text-[10px] md:text-sm text-gray-400 uppercase tracking-widest text-center">Altersklasse in DE</p>
            <p className="text-[9px] sm:text-[10px] text-gray-500 font-light mt-1 text-center">(ohne Erbe)</p>
          </div>
          <div className="px-2 md:px-4 flex flex-col justify-center items-center h-full">
            <h4 className="text-2xl sm:text-3xl md:text-4xl xl:text-5xl font-bold font-serif-elegant text-[#e0937a] mb-2 drop-shadow-[0_0_15px_rgba(224,147,122,0.4)] text-center">100%</h4>
            <p className="text-[9px] sm:text-[10px] md:text-sm text-gray-400 uppercase tracking-widest text-center">Unabhängig</p>
            <p className="text-[9px] sm:text-[10px] text-gray-500 font-light mt-1 text-center">(Keine Provisionen)</p>
          </div>
          <div className="px-2 md:px-4 flex flex-col justify-center items-center h-full">
            <h4 className="text-2xl sm:text-3xl md:text-4xl xl:text-5xl font-bold font-serif-elegant text-[#e0937a] mb-2 drop-shadow-[0_0_15px_rgba(224,147,122,0.4)] text-center">Fokus</h4>
            <p className="text-[9px] sm:text-[10px] md:text-sm text-gray-400 uppercase tracking-widest text-center">Erfolg braucht Geduld, nicht Glück</p>
          </div>
        </div>
      </section>

      {/* QUOTE 2 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Wohlstand bedeutet, Vermögenswerte zu besitzen, die verdienen, während man schläft.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— Naval Ravikant</span>
        </p>
      </div>

      {/* DEPOT */}
      <section id="depot" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden bg-[#111]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.1)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Transparenz</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase">Mein Depot-Einblick</h3>
            <p className="text-gray-400 mt-3 sm:mt-4 text-sm sm:text-base max-w-2xl mx-auto font-light">Keine Geheimnisse. Hier siehst du die Verteilung meines eigenen Portfolios. Genau dieses Fundament nutze ich, um planbar Vermögen aufzubauen.</p>
          </div>
          <div className="flex flex-col lg:flex-row items-center justify-center gap-12 sm:gap-16 lg:gap-32">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center group">
              <svg viewBox="0 0 100 100" className="-rotate-90 w-full h-full overflow-visible drop-shadow-[0_0_35px_rgba(224,147,122,0.25)]">
                <circle cx="50" cy="50" r="40" stroke="#222" strokeWidth="8" fill="none" />
                <circle cx="50" cy="50" r="40" stroke={colors.krypto} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.krypto / 100) * circumference} ${circumference}`} strokeDashoffset={kryptoOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "krypto" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "krypto" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(197,160,89,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)} />
                <circle cx="50" cy="50" r="40" stroke={colors.aktien} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.aktien / 100) * circumference} ${circumference}`} strokeDashoffset={aktienOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "aktien" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "aktien" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(224,147,122,0.8)]" : ""}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)} />
                <circle cx="50" cy="50" r="40" stroke={colors.etfs} strokeWidth="8" fill="none" strokeDasharray={`${(depotWerte.etfs / 100) * circumference} ${circumference}`} strokeDashoffset={etfOffset} className={`transition-all duration-500 cursor-pointer ${hoveredAsset && hoveredAsset !== "etfs" ? "opacity-10" : "opacity-100"} ${hoveredAsset === "etfs" ? "stroke-[12px] drop-shadow-[0_0_15px_rgba(239,231,221,0.6)]" : ""}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif-elegant transition-colors duration-500 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ color: centerData.color }}>{centerData.pct}%</span>
                <span className="text-[10px] sm:text-[11px] md:text-xs text-gray-400 tracking-widest uppercase mt-1 sm:mt-2 transition-all duration-500">{centerData.label}</span>
              </div>
            </div>
            <div className="w-full max-w-md flex flex-col">
              <div className="space-y-2 mb-8 sm:mb-10">
                <div className={`flex items-center justify-between py-2 sm:py-3 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "etfs" ? "bg-[#efe7dd]/10 scale-[1.02] border-[#efe7dd]/40 shadow-[0_0_20px_rgba(239,231,221,0.15)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("etfs")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_8px_rgba(239,231,221,0.6)]" style={{ backgroundColor: colors.etfs }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "etfs" ? "text-white" : ""}`}>Welt-ETFs</span>
                  </div>
                  <span className="text-gray-400 font-bold text-sm sm:text-base">{depotWerte.etfs} %</span>
                </div>
                <div className={`flex items-center justify-between py-2 sm:py-3 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "aktien" ? "bg-[#e0937a]/15 scale-[1.02] border-[#e0937a]/40 shadow-[0_0_20px_rgba(224,147,122,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("aktien")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(224,147,122,0.7)]" style={{ backgroundColor: colors.aktien }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "aktien" ? "text-[#e0937a]" : ""}`}>Einzelaktien</span>
                  </div>
                  <span className="text-gray-400 font-bold text-sm sm:text-base">{depotWerte.aktien} %</span>
                </div>
                <div className={`flex items-center justify-between py-2 sm:py-3 px-3 sm:px-4 rounded-xl cursor-pointer transition-all duration-500 border ${hoveredAsset === "krypto" ? "bg-[#c5a059]/15 scale-[1.02] border-[#c5a059]/40 shadow-[0_0_20px_rgba(197,160,89,0.2)]" : hoveredAsset ? "opacity-30 border-transparent" : "hover:bg-white/5 border-transparent"}`} onMouseEnter={() => setHoveredAsset("krypto")} onMouseLeave={() => setHoveredAsset(null)}>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm shadow-[0_0_10px_rgba(197,160,89,0.7)]" style={{ backgroundColor: colors.krypto }}></div>
                    <span className={`font-medium text-base sm:text-lg transition-colors duration-300 ${hoveredAsset === "krypto" ? "text-[#c5a059]" : ""}`}>Krypto</span>
                  </div>
                  <span className="text-gray-400 font-bold text-sm sm:text-base">{depotWerte.krypto} %</span>
                </div>
              </div>
              <div className="bg-gradient-to-r from-[#e0937a]/15 to-transparent p-5 sm:p-6 rounded-xl border border-[#e0937a]/30 shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.4)] relative overflow-hidden group hover:border-[#e0937a]/60 transition-colors">
                <Clock className="absolute -right-4 -top-4 w-20 h-20 sm:w-24 sm:h-24 text-[#e0937a] opacity-10 group-hover:scale-110 transition-transform duration-700" />
                <div className="relative z-10">
                  <h4 className="font-bold text-[#e0937a] tracking-wider uppercase text-xs sm:text-sm mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.3)]">Mein Ziel: Coast FIRE</h4>
                  <p className="text-xl sm:text-2xl font-serif-elegant text-[#efe7dd] mb-4 sm:mb-5">12. Juni 2030</p>
                  <div className="flex gap-3 sm:gap-4">
                    <div className="text-center">
                      <div className="text-xl sm:text-2xl md:text-3xl font-bold bg-[#111] px-2 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Tage}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Tage</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl sm:text-2xl md:text-3xl font-bold bg-[#111] px-2 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Std}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Std</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl sm:text-2xl md:text-3xl font-bold bg-[#111] px-2 sm:px-3 py-1 rounded border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">{timeLeft.Min}</div>
                      <div className="text-[9px] sm:text-[10px] text-gray-400 uppercase mt-1 tracking-widest">Min</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl sm:text-2xl md:text-3xl font-bold bg-[#e0937a]/20 text-[#e0937a] px-2 sm:px-3 py-1 rounded border border-[#e0937a]/30 animate-pulse shadow-[0_0_20px_rgba(224,147,122,0.4)]">{timeLeft.Sek}</div>
                      <div className="text-[9px] sm:text-[10px] text-[#e0937a] uppercase mt-1 tracking-widest">Sek</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-6 sm:mt-8 p-5 sm:p-6 border border-[#e0937a]/30 rounded-xl bg-gradient-to-r from-[#e0937a]/15 via-[#1a1a1a] to-[#111] flex justify-between items-center shadow-[0_10px_30px_rgba(224,147,122,0.2)] hover:shadow-[0_15px_40px_rgba(224,147,122,0.35)] hover:border-[#e0937a]/60 transition-all duration-500 relative overflow-hidden group">
                <div className="absolute inset-0 bg-[#e0937a] opacity-0 group-hover:opacity-5 transition-opacity duration-500"></div>
                <div className="relative z-10">
                  <span className="block text-[10px] text-[#e0937a] font-bold uppercase tracking-widest mb-1 drop-shadow-[0_0_5px_rgba(224,147,122,0.4)]">Das Endgame</span>
                  <span className="text-base sm:text-lg font-bold text-[#efe7dd]">Full FIRE Status</span>
                </div>
                <span className="font-serif-elegant text-[#efe7dd] font-bold text-3xl sm:text-4xl drop-shadow-[0_0_15px_rgba(224,147,122,0.6)] relative z-10">2036</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {}
      <section id="rechner" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#1a1a1a] border-t border-white/5 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Die nackte Mathematik</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-4 sm:mb-6">Das kostet dich das Warten</h3>
            <p className="text-gray-400 font-light text-sm sm:text-base max-w-2xl mx-auto">
              Jeden Tag, den dein Geld unverzinst auf dem Girokonto liegt, frisst die Inflation still und heimlich deine Kaufkraft auf. Lass uns ansehen, was aus <span className="text-[#efe7dd] font-semibold">{startkapital.toLocaleString("de-DE")} €</span> wird:
            </p>
          </div>
          <div className="bg-[#111] rounded-2xl border border-white/5 p-6 sm:p-8 md:p-12 shadow-[0_10px_40px_rgba(0,0,0,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/50 via-transparent to-[#e0937a]"></div>
            <div className="flex flex-col lg:flex-row flex-wrap items-center justify-center gap-4 lg:gap-5 mb-10 sm:mb-12">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" role="group" aria-label="Startbetrag wählen">
                {[5000, 10000, 25000].map((betrag) => (
                  <button
                    key={betrag}
                    type="button"
                    onClick={() => setStartkapital(betrag)}
                    className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${
                      startkapital === betrag
                        ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105"
                        : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"
                    }`}
                  >
                    {betrag.toLocaleString("de-DE")} €
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2 sm:gap-3" role="group" aria-label="Anlagehorizont wählen">
                <button type="button" onClick={() => setCalcYears(5)} className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 5 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 5 Jahren</button>
                <button type="button" onClick={() => setCalcYears(10)} className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 10 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 10 Jahren</button>
                <button type="button" onClick={() => setCalcYears(20)} className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 20 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 20 Jahren</button>
                <button type="button" onClick={() => setCalcYears(30)} className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${calcYears === 30 ? "bg-[#e0937a] text-[#1a1a1a] shadow-[0_0_20px_rgba(224,147,122,0.5)] scale-105" : "bg-[#222] text-gray-400 hover:text-[#efe7dd] hover:bg-[#333]"}`}>Nach 30 Jahren</button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-16 items-center">
              <div className="text-center p-6 sm:p-8 rounded-xl border border-red-900/30 bg-red-900/10 relative overflow-hidden group hover:border-red-900/50 transition-colors">
                <h4 className="text-lg sm:text-xl text-gray-300 font-medium mb-2">Girokonto / Sparbuch</h4>
                <p className="text-xs sm:text-sm text-gray-500 mb-4 sm:mb-6 font-light">Kaufkraft (bei ~3% Inflation)</p>
                <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-red-400/90 mb-4 font-serif-elegant">{kaufkraft.toLocaleString("de-DE")} €</div>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 text-red-400/90 bg-red-400/10 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium">
                  <TrendingDown className="w-3 h-3 sm:w-4 sm:h-4" /> Verlust von {(startkapital - kaufkraft).toLocaleString("de-DE")} €
                </div>
              </div>
              <div className="text-center p-6 sm:p-8 rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/5 relative overflow-hidden group hover:border-[#e0937a]/60 hover:shadow-[0_0_30px_rgba(224,147,122,0.15)] transition-all duration-500">
                <h4 className="text-lg sm:text-xl text-[#efe7dd] font-medium mb-2">Investiert / Depot</h4>
                <p className="text-xs sm:text-sm text-gray-400 mb-4 sm:mb-6 font-light">Endwert (bei ~8% Rendite p.a.)</p>
                <div className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#e0937a] mb-4 font-serif-elegant drop-shadow-[0_0_10px_rgba(224,147,122,0.4)]">{etfWert.toLocaleString("de-DE")} €</div>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 text-green-400 bg-green-400/10 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium">
                  <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" /> Wachstum von {(etfWert - startkapital).toLocaleString("de-DE")} €
                </div>
              </div>
            </div>
            <p className="text-center text-lg sm:text-xl md:text-2xl font-serif-elegant text-gray-400 mt-10 sm:mt-12 mb-4 sm:mb-6">
              Das ist kein Glückspiel, sondern reine Mathematik. Wer wartet, verliert jeden Tag bares Geld an ein fehlerhaftes System. Wer handelt, lässt die Zeit für sich arbeiten. Deine Zeit ist <span className="text-[#efe7dd] font-bold drop-shadow-[0_0_10px_rgba(224,147,122,0.4)]">JETZT!</span>
            </p>
            <p className="text-center text-[10px] sm:text-[11px] text-gray-500 mt-4 font-light max-w-xl mx-auto">
              *Beispielhafte historische Durchschnittswerte. Inflation entwertet dein Geld. Ein weltweit gestreuter Aktien-ETF brachte historisch durchschnittlich ca. 8 % Rendite pro Jahr.
            </p>
          </div>
        </div>
      </section>

      {/* QUOTE 3 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Das größte Risiko ist, gar kein Risiko einzugehen.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— Mark Zuckerberg</span>
        </p>
      </div>

      {/* FINANZ-RECHNER SEKTION */}
      <section
        id="rechner-hub"
        aria-labelledby="finanz-rechner-heading"
        className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative bg-[#1a1a1a] border-y border-[#e0937a]/15 py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.08)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">
              SELBST-CHECK
            </p>
            <h3
              id="finanz-rechner-heading"
              className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-4 text-[#efe7dd]"
            >
              6 FINANZ-RECHNER
            </h3>
            <p className="text-gray-400 font-light text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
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
                  className="relative overflow-hidden bg-[#111] border border-white/5 p-5 sm:p-7 rounded-2xl text-left flex flex-col justify-between min-h-[140px] sm:min-h-[160px] group transition-all duration-500 cursor-pointer hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0937a]/70 min-w-0"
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
                    <span className="block font-serif-elegant text-base sm:text-xl font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors leading-snug break-words">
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

      {}
      <section id="mentoring" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative bg-[#111] pt-16 sm:pt-24 pb-12 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.08)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-6 sm:mb-8 drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">Das 16-Modul Mentoring</h3>
            <div className="border-t-4 border-[#e0937a] pt-6 sm:pt-8 pb-8 sm:pb-10 px-6 sm:px-8 mb-12 sm:mb-16 bg-gradient-to-b from-[#e0937a]/15 to-transparent rounded-b-xl shadow-[inset_0_10px_30px_-10px_rgba(224,147,122,0.3)] text-left md:text-center mx-auto max-w-3xl">
              <p className="text-base sm:text-lg md:text-xl text-[#efe7dd] leading-relaxed font-light">
                Du möchtest eine intensive 1:1 Betreuung? Im Mentoring gehen wir deinen Vermögensaufbau ganz individuell an. Wir schaffen eine solide Struktur für deinen Alltag, besprechen die Basics und richten dein Portfolio gemeinsam und fehlerfrei ein.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 text-left mb-12 sm:mb-16 max-w-5xl mx-auto">
            <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-10 rounded-xl border border-white/5 relative overflow-hidden group flex flex-col h-full hover:-translate-y-2 hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#1a1a1a] hover:to-[#e0937a]/10 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500">
              <span className="absolute top-4 right-5 sm:right-6 text-[80px] sm:text-[100px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.08] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none font-serif-elegant">01</span>
              <div className="relative z-10 flex flex-col flex-1 h-full">
                <div className="flex-1 flex flex-col">
                  <h4 className="text-lg sm:text-xl font-serif-elegant font-bold text-[#efe7dd] border-b border-[#e0937a]/20 pb-2 sm:pb-3 mb-4 pr-12 group-hover:border-[#e0937a]/50 transition-colors">Das Fundament & Der Neustart</h4>
                  <p className="text-xs sm:text-[13px] md:text-[15px] text-gray-400 font-light leading-relaxed mb-6">Wir räumen deine Finanzen ein für alle Mal gründlich auf. Wir starten ganz am Anfang und klären einfach und logisch, was Geld überhaupt ist, wie unser modernes Geldsystem funktioniert und warum einfaches Sparen auf dem Sparbuch dich durch die Inflation garantiert ärmer macht. Danach decken wir versteckte Kostenfresser auf, stoppen unüberlegte Spontankäufe und kündigen überflüssige Abos direkt im Live-Call.</p>
                </div>
                <div className="pt-5 sm:pt-6 border-t border-white/10 mt-auto min-h-0 sm:min-h-[180px] md:min-h-[180px] flex flex-col justify-start">
                  <span className="text-[#e0937a] font-bold uppercase tracking-widest text-[10px] mb-2 block">Dein Ergebnis:</span>
                  <p className="text-[#efe7dd] font-medium leading-relaxed text-xs sm:text-[13px] md:text-sm">Ein eiserner Notgroschen für ruhigen Schlaf und ein fehlerfrei eingerichtetes Depot. Du verstehst ab jetzt die Spielregeln des Geldes, hast jeden Monat mehr Cash zum Investieren freigeschaufelt und bist zu 100 % startbereit.</p>
                </div>
              </div>
            </div>
            <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-10 rounded-xl border border-white/5 relative overflow-hidden group flex flex-col h-full hover:-translate-y-2 hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#1a1a1a] hover:to-[#e0937a]/10 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500">
              <span className="absolute top-4 right-5 sm:right-6 text-[80px] sm:text-[100px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.08] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none font-serif-elegant">02</span>
              <div className="relative z-10 flex flex-col flex-1 h-full">
                <div className="flex-1 flex flex-col">
                  <h4 className="text-lg sm:text-xl font-serif-elegant font-bold text-[#efe7dd] border-b border-[#e0937a]/20 pb-2 sm:pb-3 mb-4 pr-12 group-hover:border-[#e0937a]/50 transition-colors">Die Basics & Dein ETF-Sparplan</h4>
                  <p className="text-xs sm:text-[13px] md:text-[15px] text-gray-400 font-light leading-relaxed mb-6">Wir stellen deine Finanzen auf ein logisches Kontensystem um und automatisieren deine Sparrate komplett. Ohne, dass du jeden Monat manuell eingreifen musst. Du lernst die wichtigsten Grundlagen der Finanzwelt, wie Zinseszins, Diversifikation und Indexfonds funktionieren – ganz ohne kompliziertes Fachchinesisch.</p>
                </div>
                <div className="pt-5 sm:pt-6 border-t border-white/10 mt-auto min-h-0 sm:min-h-[180px] md:min-h-[180px] flex flex-col justify-start">
                  <span className="text-[#e0937a] font-bold uppercase tracking-widest text-[10px] mb-2 block">Dein Ergebnis:</span>
                  <p className="text-[#efe7dd] font-medium leading-relaxed text-xs sm:text-[13px] md:text-sm">Dein erstes großes Sicherheitsnetz steht. Ein solider Kern aus weltweiten ETFs läuft ab jetzt zu 100 % auf Autopilot im Hintergrund. Dein Geld arbeitet für dich, während du schläfst.</p>
                </div>
              </div>
            </div>
            <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-10 rounded-xl border border-white/5 relative overflow-hidden group flex flex-col h-full hover:-translate-y-2 hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#1a1a1a] hover:to-[#e0937a]/10 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500">
              <span className="absolute top-4 right-5 sm:right-6 text-[80px] sm:text-[100px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.08] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none font-serif-elegant">03</span>
              <div className="relative z-10 flex flex-col flex-1 h-full">
                <div className="flex-1 flex flex-col">
                  <h4 className="text-lg sm:text-xl font-serif-elegant font-bold text-[#efe7dd] border-b border-[#e0937a]/20 pb-2 sm:pb-3 mb-4 pr-12 group-hover:border-[#e0937a]/50 transition-colors">Der Turbo (Deine ersten Einzelaktien)</h4>
                  <p className="text-xs sm:text-[13px] md:text-[15px] text-gray-400 font-light leading-relaxed mb-6">Jetzt schalten wir den Zusatz-Motor für dein Depot ein. Wir gehen gemeinsam in die Praxis und machen Schritt für Schritt deine ersten Käufe von ausgewählten Qualitätsaktien (Satelliten). Du lernst, zu welchen Uhrzeiten man einkauft und wie du dich komplett von nervösen Börsen-News abschottest.</p>
                </div>
                <div className="pt-5 sm:pt-6 border-t border-white/10 mt-auto min-h-0 sm:min-h-[180px] md:min-h-[180px] flex flex-col justify-start">
                  <span className="text-[#e0937a] font-bold uppercase tracking-widest text-[10px] mb-2 block">Dein Ergebnis:</span>
                  <p className="text-[#efe7dd] font-medium leading-relaxed text-xs sm:text-[13px] md:text-sm">Du beherrschst einen glasklaren, logischen Filter für starke Unternehmen. Du investierst ab jetzt nur noch in krisensichere Firmen mit echten Gewinnen, die du in 3 einfachen Sätzen selbst erklären kannst.</p>
                </div>
              </div>
            </div>
            <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-10 rounded-xl border border-white/5 relative overflow-hidden group flex flex-col h-full hover:-translate-y-2 hover:border-[#e0937a]/40 hover:bg-gradient-to-br hover:from-[#1a1a1a] hover:to-[#e0937a]/10 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500">
              <span className="absolute top-4 right-5 sm:right-6 text-[80px] sm:text-[100px] font-bold text-white/[0.03] group-hover:text-[#e0937a]/[0.08] group-hover:scale-110 origin-top-right transition-all duration-500 leading-none pointer-events-none font-serif-elegant">04</span>
              <div className="relative z-10 flex flex-col flex-1 h-full">
                <div className="flex-1 flex flex-col">
                  <h4 className="text-lg sm:text-xl font-serif-elegant font-bold text-[#efe7dd] border-b border-[#e0937a]/20 pb-2 sm:pb-3 mb-4 pr-12 group-hover:border-[#e0937a]/50 transition-colors">Absicherung & Deine Freiheit</h4>
                  <p className="text-xs sm:text-[13px] md:text-[15px] text-gray-400 font-light leading-relaxed mb-6">Wir bereiten dich perfekt auf schlechte Zeiten an der Börse vor, damit du bei einem Crash keine Panik bekommst, sondern die Ruhe bewahrst und die Schnäppchenkurse für dich nutzt. Gleichzeitig planen wir ganz konkret, ab wann du finanziell komplett auf eigenen Beinen stehen kannst und berechnen dein Exit-Szenario.</p>
                </div>
                <div className="pt-5 sm:pt-6 border-t border-white/10 mt-auto min-h-0 sm:min-h-[180px] md:min-h-[180px] flex flex-col justify-start">
                  <span className="text-[#e0937a] font-bold uppercase tracking-widest text-[10px] mb-2 block">Dein Ergebnis:</span>
                  <p className="text-[#efe7dd] font-medium leading-relaxed text-xs sm:text-[13px] md:text-sm">Du hast das richtige Mindset und kennst deine exakten Zahlen für die finanzielle Unabhängigkeit. Du bist ab jetzt dein eigener, absolut sicherer und unabhängiger Finanzchef.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto bg-[#1a1a1a] border border-[#e0937a]/50 p-6 sm:p-8 md:p-10 rounded-2xl shadow-[0_10px_40px_-10px_rgba(224,147,122,0.2)] mb-12 sm:mb-16 relative overflow-hidden text-left group">
            <div className="absolute inset-0 bg-gradient-to-r from-[#e0937a]/10 via-transparent to-[#e0937a]/5 opacity-50 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-3 sm:gap-4 mb-5 sm:mb-6 border-b border-[#e0937a]/20 pb-3 sm:pb-4">
                <Target className="w-8 h-8 sm:w-10 sm:h-10 text-[#e0937a] drop-shadow-[0_0_8px_rgba(224,147,122,0.5)]" />
                <h4 className="text-xl sm:text-2xl md:text-3xl font-serif-elegant font-bold text-[#efe7dd]">Das Yagibasan Extra: Die 100-Euro-Challenge</h4>
              </div>
              <div className="space-y-5 sm:space-y-6">
                <div>
                  <span className="text-[#e0937a] font-bold tracking-widest uppercase text-xs sm:text-sm block mb-1">Was wir machen:</span>
                  <p className="text-gray-300 font-light text-sm sm:text-base leading-relaxed">Wir fangen sofort in der ersten Woche an, echtes Geld für dich freizuschaufeln. Statt nur über die Börse zu reden, machen wir die 100-Euro-Challenge: Wir durchleuchten gemeinsam deine laufenden Fixkosten und alten Verträge im Live-Call.</p>
                </div>
                <div>
                  <span className="text-[#e0937a] font-bold tracking-widest uppercase text-xs sm:text-sm block mb-1">Dein direkter Mehrwert:</span>
                  <p className="text-gray-300 font-light text-sm sm:text-base leading-relaxed">Aus Erfahrung zeigt sich: Bei den allermeisten Teilnehmern finden wir versteckte Potenziale von 50 bis über 100 Euro im Monat, die sich ohne jeglichen Verzicht auf Lebensqualität sofort einsparen lassen. Damit hat sich ein großer Teil deines Mentorings schon in der ersten Woche im echten Leben von ganz alleine refinanziert.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <a href="#" onClick={handleOpenModal} className="group flex items-center gap-3 sm:gap-4 bg-[#1a1a1a] border-2 border-[#e0937a] text-[#e0937a] font-bold px-8 sm:px-10 py-4 sm:py-5 rounded-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_40px_rgba(224,147,122,0.5)] transition-all duration-300 relative z-10 text-sm sm:text-base">
              Zum Erstgespräch bewerben
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>
        </div>
      </section>

      {/* QUOTE 4 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Der erste Schritt, um irgendwohin zu gelangen, besteht darin, zu entscheiden, dass man nicht dort bleiben wird, wo man gerade ist.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— J.P. Morgan</span>
        </p>
      </div>

      {}
      <section id="premium" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden bg-[#1a1a1a]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,rgba(224,147,122,0.08)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Die Community</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-4 sm:mb-6">Was erwartet dich im Premium?</h3>
            <p className="text-gray-400 font-light text-sm sm:text-base max-w-2xl mx-auto">Für alle, die genau wissen wollen, wie ich im Alltag investiere. Ein strukturierter Einblick direkt in den Maschinenraum meines Vermögensaufbaus.</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 sm:gap-16 items-center">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
              <div className="bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-xl hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-1 transition-all duration-300 shadow-[0_5px_15px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_rgba(224,147,122,0.3)] group">
                <LineChart className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] mb-4 group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
                <h4 className="text-lg sm:text-xl font-serif-elegant mb-2 sm:mb-3 font-semibold text-[#efe7dd]">Aktien & Setups</h4>
                <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Konkrete Einblicke, wann ich welche Einzelaktie kaufe oder verkaufe – nachvollziehbar und völlig transparent.</p>
              </div>
              <div className="bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-xl hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-1 transition-all duration-300 shadow-[0_5px_15px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_rgba(224,147,122,0.3)] group">
                <CalendarDays className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] mb-4 group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
                <h4 className="text-base sm:text-lg md:text-xl font-serif-elegant mb-2 sm:mb-3 font-semibold text-[#efe7dd] break-words hyphens-auto">Dividenden-Kalender</h4>
                <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Mein monatlicher Cashflow. Sieh genau, welche Unternehmen wann ausschütten und wie passives Einkommen wächst.</p>
              </div>
              <div className="bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-xl hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-1 transition-all duration-300 shadow-[0_5px_15px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_rgba(224,147,122,0.3)] group">
                <TrendingUp className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] mb-4 group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
                <h4 className="text-lg sm:text-xl font-serif-elegant mb-2 sm:mb-3 font-semibold text-[#efe7dd]">Strategie-Updates</h4>
                <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Regelmäßige Einordnung der aktuellen Marktphase. Damit du verstehst, warum ich welche Entscheidungen treffe.</p>
              </div>
              <div className="bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-xl hover:border-[#e0937a]/50 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-1 transition-all duration-300 shadow-[0_5px_15px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_rgba(224,147,122,0.3)] group">
                <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 text-[#e0937a] mb-4 group-hover:scale-110 transition-transform drop-shadow-[0_0_8px_rgba(224,147,122,0.4)]" />
                <h4 className="text-lg sm:text-xl font-serif-elegant mb-2 sm:mb-3 font-semibold text-[#efe7dd]">Exklusive Q&As</h4>
                <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Dein direkter Draht. Stell mir in einem geschlossenen Rahmen deine Fragen und lass uns Meinungen abgleichen.</p>
              </div>
            </div>
            <div className="w-full flex justify-center">
              <div className="relative w-full max-w-lg aspect-[4/3] bg-[#222] border border-[#e0937a]/30 rounded-xl shadow-[0_0_50px_rgba(224,147,122,0.15)] hover:shadow-[0_0_80px_rgba(224,147,122,0.4)] transition-shadow duration-500 flex flex-col items-center justify-center p-6 sm:p-8 text-center overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-6 sm:h-8 bg-[#333] flex items-center px-3 sm:px-4 gap-1.5 sm:gap-2 border-b border-black/50">
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-500"></div>
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-yellow-500"></div>
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-500"></div>
                </div>
                <Lock className="w-12 h-12 sm:w-16 sm:h-16 text-[#e0937a] mb-3 sm:mb-4 mt-4 sm:mt-6 drop-shadow-[0_0_10px_rgba(224,147,122,0.5)]" />
                <h4 className="font-bold text-xl sm:text-2xl mb-1 sm:mb-2 font-serif-elegant text-[#efe7dd]">Premium Zugang</h4>
                <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-widest mb-6 sm:mb-8">Bald verfügbar</p>
                <a href="#pakete" className="bg-[#e0937a] text-[#1a1a1a] font-bold px-6 sm:px-8 py-3 sm:py-4 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)] transition-all duration-300 text-sm sm:text-base">Zu den Preisen</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {}
      <section id="pakete" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 border-y border-white/5 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-10 sm:mb-12">
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-3 sm:mb-4">Wähle deinen Weg</h3>
            <p className="text-gray-400 font-light text-sm sm:text-base">Ehrlich und transparent. Such dir das Paket aus, das am besten zu deiner aktuellen Phase passt.</p>
          </div>

          <div className="flex justify-center items-center gap-3 sm:gap-4 mb-12 sm:mb-16">
            <span className={`text-xs sm:text-sm font-bold uppercase tracking-widest transition-colors ${!isYearly ? 'text-[#efe7dd]' : 'text-gray-500'}`}>Monatlich</span>
            <button onClick={() => setIsYearly(!isYearly)} className="w-14 h-7 sm:w-16 sm:h-8 bg-[#1a1a1a] rounded-full p-1 border border-[#e0937a]/30 relative transition-colors duration-300 focus:outline-none shadow-[inset_0_0_10px_rgba(0,0,0,0.5)] flex-shrink-0">
              <div className={`w-5 h-5 sm:w-6 sm:h-6 bg-[#e0937a] rounded-full shadow-[0_0_10px_rgba(224,147,122,0.5)] transform transition-transform duration-300 ${isYearly ? 'translate-x-7 sm:translate-x-8' : 'translate-x-0'}`}></div>
            </button>
            <div className="flex flex-col items-start">
              <span className={`text-xs sm:text-sm font-bold uppercase tracking-widest transition-colors ${isYearly ? 'text-[#e0937a] drop-shadow-[0_0_8px_rgba(224,147,122,0.3)]' : 'text-gray-500'}`}>Jährlich</span>
            </div>
          </div>

          <div 
            ref={pricingScrollRef}
            onScroll={handlePricingScroll}
            className="flex md:grid md:grid-cols-3 gap-6 sm:gap-8 overflow-x-auto md:overflow-visible snap-x snap-mandatory md:snap-none pb-8 md:pb-0 pt-4 md:pt-0 scrollbar-hide scroll-smooth"
          >
            <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-[#1a1a1a] border border-white/10 rounded-xl p-6 sm:p-8 flex flex-col opacity-90 hover:opacity-100 transition-opacity">
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 text-gray-300">Starter</h4>
              <div className="text-3xl sm:text-4xl font-bold mb-5 sm:mb-6 text-[#efe7dd]">0 € <span className="text-xs sm:text-sm text-gray-500 font-light">/ dauerhaft</span></div>
              <ul className="space-y-3 sm:space-y-4 mb-8 sm:mb-10 flex-1 text-xs sm:text-sm text-gray-400">
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Basis-Finanzwissen</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Der Excel-Budgetplaner</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Regelmäßiger E-Mail-Newsletter</li>
                <li className="flex items-center gap-2 sm:gap-3 text-gray-600"><X className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" /> Einblick in Aktien-Käufe</li>
                <li className="flex items-center gap-2 sm:gap-3 text-gray-600"><X className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" /> Dividendenkalender & Analysen</li>
                <li className="flex items-center gap-2 sm:gap-3 text-gray-600"><X className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" /> 1:1 Betreuung</li>
              </ul>
              <a href="#newsletter" className="w-full text-center border border-gray-600 text-gray-300 font-bold px-4 sm:px-6 py-3 sm:py-4 rounded-sm hover:bg-gray-800 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] transition-all duration-300 text-sm sm:text-base">Kostenlos mitlesen</a>
            </div>
            
            <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-gradient-to-b from-[#1a1a1a] to-[#e0937a]/15 border-2 border-[#e0937a] rounded-xl p-6 sm:p-8 flex flex-col transform md:-translate-y-4 shadow-[0_0_40px_rgba(224,147,122,0.3)] hover:shadow-[0_0_70px_rgba(224,147,122,0.5)] transition-all duration-500 relative z-10">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#e0937a] text-[#1a1a1a] text-[10px] sm:text-xs font-bold uppercase tracking-widest px-3 sm:px-4 py-1 rounded-sm shadow-[0_5px_15px_rgba(224,147,122,0.5)] whitespace-nowrap">Am Beliebtesten</div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 text-[#e0937a] drop-shadow-[0_0_8px_rgba(224,147,122,0.4)] mt-2">Premium</h4>
              <div className="mb-5 sm:mb-6 min-h-[90px] sm:min-h-[110px] flex flex-col justify-end">
                {!isYearly ? (
                  <div className="text-3xl sm:text-4xl font-bold text-[#efe7dd] transition-all duration-300">
                    20 € <span className="text-xs sm:text-sm text-gray-400 font-light">/ Monat</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 sm:gap-2 transition-all duration-300 animate-in fade-in">
                    <div className="inline-flex w-fit bg-[#e0937a]/10 border border-[#e0937a]/30 text-[#e0937a] px-2 sm:px-3 py-0.5 sm:py-1 rounded text-[9px] sm:text-[10px] font-bold tracking-widest uppercase items-center shadow-[0_0_10px_rgba(224,147,122,0.1)]">
                       🔥 Launch-Angebot: Limitiert auf 25 Plätze
                    </div>
                    <div className="flex items-baseline gap-2 sm:gap-3">
                      <span className="text-xl sm:text-2xl font-bold text-gray-500 line-through decoration-red-500/50">240 €</span>
                      <span className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#efe7dd] drop-shadow-[0_0_15px_rgba(224,147,122,0.5)] leading-none">200 €</span>
                    </div>
                    <span className="text-xs sm:text-sm text-[#e0937a] font-medium tracking-wide">/ im ersten Jahr</span>
                  </div>
                )}
              </div>
              <ul className="space-y-3 sm:space-y-4 mb-8 sm:mb-10 flex-1 text-xs sm:text-sm text-gray-300">
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Alles aus dem Starter-Paket</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Live-Einblicke in Einzelaktien-Käufe</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Voller Dividendenkalender</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Regelmäßige Strategie-Updates</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Premium Q&A und Austausch</li>
                <li className="flex items-center gap-2 sm:gap-3 text-gray-600"><X className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" /> 1:1 Individuelles Coaching</li>
              </ul>
              <div className="mt-auto flex flex-col gap-2 sm:gap-3">
                {!isYearly ? (
                  <a href="#" onClick={handleOpenPremiumModal} className="w-full text-center bg-[#e0937a] text-[#1a1a1a] font-bold px-4 sm:px-6 py-3 sm:py-4 rounded-sm hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)] transition-all duration-300 text-sm sm:text-base">Premium sichern</a>
                ) : (
                  <a href="#" onClick={handleOpenPremiumModal} className="w-full text-center bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#1a1a1a] font-extrabold px-4 sm:px-6 py-3 sm:py-4 rounded-sm hover:from-[#efe7dd] hover:to-[#efe7dd] hover:-translate-y-1 shadow-[0_0_25px_rgba(224,147,122,0.6)] hover:shadow-[0_15px_40px_rgba(224,147,122,0.8)] transition-all duration-300 transform scale-[1.02] text-sm sm:text-base">Launch-Angebot sichern</a>
                )}
                <p className="text-[10px] sm:text-[11px] text-center font-light mt-1 transition-colors">
                  {!isYearly ? <span className="text-gray-400">Jederzeit kündbar.</span> : <span className="text-[#e0937a] font-bold tracking-wider opacity-80">(Entspricht 16,66 € / Monat)</span>}
                </p>
              </div>
            </div>
            
            <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-[#1a1a1a] border border-white/10 rounded-xl p-6 sm:p-8 flex flex-col hover:border-[#e0937a]/40 hover:bg-gradient-to-b hover:from-[#1a1a1a] hover:to-[#e0937a]/10 hover:shadow-[0_0_35px_rgba(224,147,122,0.25)] transition-all duration-500 group">
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 text-gray-300 group-hover:text-[#e0937a] transition-colors">1:1 Mentoring</h4>
              <div className="text-3xl sm:text-4xl font-bold mb-5 sm:mb-6 text-[#efe7dd]">Auf Anfrage</div>
              <ul className="space-y-3 sm:space-y-4 mb-8 sm:mb-10 flex-1 text-xs sm:text-sm text-gray-400">
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Inklusive Premium Zugang</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Das komplette 16-Modul System</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Individuelle Depotstrukturierung</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Direkter 1:1 Support & Calls</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Dauerhafter Check deines Setups</li>
                <li className="flex items-center gap-2 sm:gap-3"><Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0" /> Mentalitäts- & Budget-Training</li>
              </ul>
              <a href="#mentoring" onClick={handleOpenModal} className="w-full text-center border-2 border-[#e0937a] text-[#e0937a] font-bold px-4 sm:px-6 py-3 sm:py-4 rounded-sm hover:bg-[#e0937a] hover:text-[#1a1a1a] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(224,147,122,0.4)] transition-all duration-300 text-sm sm:text-base">Jetzt bewerben</a>
            </div>
          </div>

          <div className="flex md:hidden justify-center mt-6 text-[#e0937a] items-center h-8 transition-all duration-300">
            {activeCardIndex === 0 && (
              <div className="flex items-center gap-2 animate-pulse transition-opacity duration-300">
                <span className="text-xs font-bold uppercase tracking-widest">Wischen ➔</span>
              </div>
            )}
            {activeCardIndex === 1 && (
              <div className="flex items-center gap-2 animate-pulse transition-opacity duration-300">
                <span className="text-xs font-bold uppercase tracking-widest">⟵ Wischen ⟶</span>
              </div>
            )}
            {activeCardIndex === 2 && (
              <div className="flex items-center gap-2 animate-pulse transition-opacity duration-300">
                <span className="text-xs font-bold uppercase tracking-widest">⟵ Wischen</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* QUOTE 5 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Beherrsche deine Emotionen, oder sie werden dich beherrschen.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— Stoisches Prinzip</span>
        </p>
      </div>

      {/* EMPFEHLUNGEN */}
      <section className="relative py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden bg-[#1a1a1a]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.06)_0%,transparent_60%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto text-center">
          <div>
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Die Basics</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-10 sm:mb-12">Meine Empfehlungen</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 text-left">
            <a href="#" className="group block bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-lg hover:border-[#e0937a]/60 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 sm:mb-3 text-[#efe7dd]">Trade Republic</h4>
              <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Sehr anfängerfreundlich und günstig. Perfekt, um deine ersten ETF-Sparpläne ganz automatisch laufen zu lassen.</p>
            </a>
            <a href="#" className="group block bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-lg hover:border-[#e0937a]/60 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 sm:mb-3 text-[#efe7dd]">Scalable Capital</h4>
              <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Eine tolle Alternative mit einer riesigen Auswahl an ETFs und einer sehr aufgeräumten App.</p>
            </a>
            <a href="#" className="group block bg-[#111] border border-[#e0937a]/20 p-6 sm:p-8 rounded-lg hover:border-[#e0937a]/60 hover:bg-gradient-to-br hover:from-[#111] hover:to-[#e0937a]/15 hover:-translate-y-2 hover:shadow-[0_15px_40px_-10px_rgba(224,147,122,0.35)] transition-all duration-500 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="w-4 h-4 text-[#e0937a]" /></div>
              <h4 className="text-xl sm:text-2xl font-serif-elegant mb-2 sm:mb-3 text-[#efe7dd]">ING</h4>
              <p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">Für mich die beste Bank für das ganz normale Girokonto und um den wichtigen Notgroschen sicher aufzubewahren.</p>
            </a>
          </div>
        </div>
      </section>

      {/* NEWSLETTER */}
      <section id="newsletter" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-10 sm:py-12 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden border-y border-[#e0937a]/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,rgba(224,147,122,0.06)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-5xl mx-auto bg-gradient-to-r from-[#e0937a] to-[#c07a63] p-[2px] rounded-xl shadow-[0_0_35px_rgba(224,147,122,0.3)] hover:shadow-[0_0_50px_rgba(224,147,122,0.4)] transition-shadow duration-500">
          <div className="bg-[#1a1a1a] p-6 sm:p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 rounded-[10px]">
            <div>
              <h3 className="text-xl sm:text-2xl md:text-3xl font-serif-elegant font-bold text-[#efe7dd] mb-2 sm:mb-3 flex items-center gap-2 sm:gap-3">
                <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a]" /> Mein Newsletter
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
                    className="w-full bg-[#111] border border-white/10 px-4 sm:px-6 py-3 sm:py-4 rounded-sm text-[#efe7dd] placeholder-gray-500 focus:outline-none focus:border-[#e0937a] transition-colors text-sm sm:text-base"
                  />
                  <button
                    type="submit"
                    disabled={!newsletterConsent || isNewsletterSubmitting}
                    className={`w-full text-center font-bold px-6 sm:px-8 py-3 sm:py-4 rounded-sm transition-all duration-300 whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base ${
                      !newsletterConsent || isNewsletterSubmitting
                        ? "bg-gray-700 text-gray-400 cursor-not-allowed opacity-70"
                        : "bg-[#e0937a] text-[#1a1a1a] hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)]"
                    }`}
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
                    <input type="checkbox" required checked={newsletterConsent} onChange={(e) => setNewsletterConsent(e.target.checked)} className="mt-1 w-3.5 h-3.5 sm:w-4 sm:h-4 accent-[#e0937a] cursor-pointer flex-shrink-0" />
                    <span className="text-[10px] sm:text-[11px] text-gray-400 font-light leading-relaxed text-left">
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
      <section id="budgetplaner" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative bg-[#1a1a1a] py-16 sm:py-20 px-5 sm:px-6 md:px-12 lg:px-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(224,147,122,0.08)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col-reverse lg:flex-row items-center gap-10 sm:gap-12 lg:gap-24">
          <div className="w-full lg:w-1/2">
            <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Für deinen Start</h2>
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-4 sm:mb-6">Der einfache Budgetplaner</h3>
            <div className="border-l-4 border-[#e0937a] pl-5 sm:pl-6 py-3 sm:py-4 mb-6 sm:mb-8 bg-gradient-to-r from-[#e0937a]/15 to-transparent rounded-r-lg shadow-[inset_10px_0_20px_-10px_rgba(224,147,122,0.3)]">
              <p className="text-[#efe7dd] font-light text-sm sm:text-base leading-relaxed">
                Ein guter Überblick ist die halbe Miete. Wenn du anfangen möchtest, deine Finanzen in den Griff zu bekommen, lade dir kostenlos meine Excel-Vorlage herunter. Simpel, alltagstauglich und ohne unnötigen Schnickschnack.
              </p>
            </div>
            {!isBudgetSuccess ? (
              <form onSubmit={handleBudgetSubmit} className="flex flex-col gap-3 sm:gap-4 w-full">
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <input
                    type="email"
                    name="email"
                    placeholder="Deine E-Mail Adresse"
                    className="flex-1 bg-[#111] border border-white/10 px-4 sm:px-6 py-3 sm:py-4 rounded-sm text-[#efe7dd] focus:outline-none focus:border-[#e0937a] transition-colors text-sm sm:text-base"
                    required
                  />
                  <button
                    type="submit"
                    disabled={!budgetConsent || isBudgetSubmitting}
                    className={`w-full sm:w-fit font-bold px-6 sm:px-10 py-3 sm:py-4 rounded-sm transition-all duration-300 whitespace-nowrap flex items-center justify-center gap-2 text-sm sm:text-base ${
                      !budgetConsent || isBudgetSubmitting
                        ? "bg-gray-700 text-gray-400 cursor-not-allowed opacity-70"
                        : "bg-[#e0937a] text-[#1a1a1a] hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)]"
                    }`}
                  >
                    {isBudgetSubmitting ? (
                      <><Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Sendet...</>
                    ) : (
                      <><BookOpen className="w-4 h-4 sm:w-5 sm:h-5" /> Planer sichern</>
                    )}
                  </button>
                </div>
                <label className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group mt-1 sm:mt-2">
                  <input type="checkbox" required checked={budgetConsent} onChange={(e) => setBudgetConsent(e.target.checked)} className="mt-1 w-3.5 h-3.5 sm:w-4 sm:h-4 accent-[#e0937a] cursor-pointer flex-shrink-0" />
                  <span className="text-[10px] sm:text-[11px] md:text-xs text-gray-400 font-light leading-relaxed text-left">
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

      {/* FAQ */}
      <section id="faq" className="scroll-mt-14 sm:scroll-mt-16 md:scroll-mt-[88px] relative py-16 sm:py-24 px-5 sm:px-6 md:px-12 lg:px-24 bg-[#111] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,147,122,0.05)_0%,transparent_70%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="text-center mb-10 sm:mb-16">
            <h3 className="text-2xl sm:text-3xl md:text-5xl font-bold uppercase mb-3 sm:mb-4 text-[#e0937a] drop-shadow-[0_0_15px_rgba(224,147,122,0.2)]">Hast du noch Fragen?</h3>
            <p className="text-gray-400 font-light text-sm sm:text-base">Bevor du dich entscheidest, findest du hier die wichtigsten Antworten rund um die Pakete und das Mentoring.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start">
            {faqs.map((faq, index) => (
              <div key={index} className={`border rounded-lg transition-all duration-300 ${openFaq === index ? "bg-gradient-to-r from-[#e0937a]/15 to-transparent border-[#e0937a]/50 shadow-[0_5px_20px_rgba(224,147,122,0.2)]" : "bg-[#1a1a1a] border-white/10 hover:border-[#e0937a]/30 hover:bg-[#e0937a]/5 hover:shadow-[0_5px_15px_rgba(224,147,122,0.1)]"}`}>
                <button onClick={() => toggleFaq(index)} className="w-full flex items-center justify-between p-4 sm:p-6 text-left focus:outline-none">
                  <span className="font-semibold text-sm sm:text-[15px] text-[#efe7dd] pr-4">{faq.question}</span>
                  <ChevronDown className={`w-4 h-4 sm:w-5 sm:h-5 text-[#e0937a] flex-shrink-0 transition-transform duration-300 ${openFaq === index ? "rotate-180" : ""}`} />
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${openFaq === index ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <p className="p-4 sm:p-6 pt-0 text-gray-400 leading-relaxed font-light text-xs sm:text-sm">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* QUOTE 6 */}
      <div className="w-full bg-[#0a0a0a] py-10 sm:py-12 px-5 sm:px-6 text-center border-y border-[#e0937a]/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#e0937a]/5 to-transparent"></div>
        <p className="relative z-10 text-lg sm:text-xl md:text-2xl font-serif-elegant italic text-[#efe7dd] max-w-4xl mx-auto leading-relaxed px-4">
          „Das Schicksal mischt die Karten, aber du spielst das Spiel.“
          <span className="block mt-4 text-xs sm:text-sm font-sans font-bold text-[#e0937a] tracking-widest uppercase not-italic">— Marc Aurel</span>
        </p>
      </div>

      {}
      <footer className="bg-[#0a0a0a] border-t border-white/5 py-12 px-5 sm:px-6 md:px-12 lg:px-24 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(224,147,122,0.1)_0%,transparent_50%)] pointer-events-none"></div>
        <div className="relative z-10 max-w-7xl mx-auto flex flex-col gap-10 sm:gap-12">
          <div className="flex justify-center pb-6 sm:pb-8 border-b border-white/5">
            <h2 className="text-[#e0937a] font-bold tracking-[0.6em] sm:tracking-[0.8em] uppercase text-xs sm:text-sm md:text-xl drop-shadow-[0_0_15px_rgba(224,147,122,0.5)]">
              Werte für Generationen
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[0.8fr_1.2fr_1fr_1.2fr] gap-10 sm:gap-12 text-left">
            <div className="flex justify-center lg:justify-start">
              <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 object-contain drop-shadow-[0_0_20px_rgba(224,147,122,0.15)] hover:scale-105 transition-transform cursor-pointer opacity-80 hover:opacity-100" />
            </div>
            <div className="flex flex-col gap-4 sm:gap-5 pl-8 sm:pl-12 lg:pl-8 mx-auto md:mx-0 w-fit md:w-auto">
              <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-full max-w-[200px]">Kontakt</h4>
              <div className="flex items-start gap-3 sm:gap-4 group cursor-pointer relative -ml-10 sm:-ml-12">
                <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="pt-1 text-sm sm:text-base">
                  <p className="text-gray-400 font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">Yagibasan Capital</p>
                  <p className="text-gray-400 font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">Untere Wiesenstraße 30</p>
                  <p className="text-gray-400 font-light group-hover:text-[#efe7dd] transition-colors leading-relaxed whitespace-nowrap">57271 Hilchenbach</p>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:gap-4 group cursor-pointer mt-1 relative -ml-10 sm:-ml-12">
                <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                  <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <a href="mailto:office@yagibasan-capital.de" className="text-gray-400 font-light group-hover:text-[#e0937a] transition-colors whitespace-nowrap text-sm sm:text-base">office@yagibasan-capital.de</a>
              </div>
              <div className="flex items-center gap-3 sm:gap-4 group cursor-pointer mt-1 relative -ml-10 sm:-ml-12">
                <div className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 flex items-center justify-center text-[#e0937a] group-hover:bg-[#e0937a] group-hover:text-[#1a1a1a] group-hover:shadow-[0_0_15px_rgba(224,147,122,0.5)] transition-all duration-300">
                  <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <a href="tel:015753698917" className="text-gray-400 font-light group-hover:text-[#e0937a] transition-colors whitespace-nowrap text-sm sm:text-base">0157 53 69 89 17</a>
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:gap-4 text-center md:text-left items-center md:items-start">
              <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-fit">Rechtliches</h4>
              <a href="#impressum" onClick={saveScrollBeforeLegal} className="text-gray-400 text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all">Impressum</a>
              <a href="#datenschutz" onClick={saveScrollBeforeLegal} className="text-gray-400 text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all">Datenschutzerklärung</a>
              <button type="button" onClick={handleOpenCookieSettings} className="text-gray-400 text-sm sm:text-base font-light hover:text-[#e0937a] md:hover:translate-x-1 transition-all cursor-pointer bg-transparent border-0 p-0 text-center md:text-left">Cookie-Einstellungen</button>
            </div>
            <div className="flex flex-col gap-3 sm:gap-4 text-center md:text-left items-center md:items-start">
              <h4 className="text-[#efe7dd] font-semibold text-base sm:text-lg mb-1 sm:mb-2 border-b border-[#e0937a]/30 pb-2 inline-block w-fit">Hinweis</h4>
              <p className="text-gray-400 font-light text-xs sm:text-sm leading-relaxed max-w-sm">
                Die Inhalte dieser Website dienen ausschließlich der allgemeinen Information und stellen ausdrücklich keine Anlageberatung dar. Ein verbindlicher Mentoring-Vertrag kommt erst nach einem persönlichen Erstgespräch zustande.
              </p>
            </div>
          </div>
        </div>
        <div className="mt-12 sm:mt-16 text-[10px] sm:text-xs text-gray-600 relative z-10 border-t border-white/5 pt-6 sm:pt-8 font-light text-center max-w-4xl mx-auto leading-relaxed">
          Keine Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG und der GewO (§ 34f/h).
          <br /><br />© {new Date().getFullYear()} Burak Yagibasan. Alle Rechte vorbehalten.
        </div>
      </footer>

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

      {}
      {isPremiumModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClosePremiumModal();
          }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/90 sm:bg-black/80 backdrop-blur-md overflow-y-auto"
        >
          <div className="relative w-full h-full sm:h-auto sm:max-w-3xl bg-[#111] sm:border border-[#e0937a]/30 sm:rounded-2xl shadow-[0_0_50px_rgba(224,147,122,0.15)] my-auto flex flex-col sm:max-h-[90vh]">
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
            <button onClick={handleClosePremiumModal} className="absolute top-4 sm:top-6 right-4 sm:right-6 text-gray-400 hover:text-[#e0937a] hover:rotate-90 transition-all z-20 bg-black/50 sm:bg-transparent p-2 sm:p-0 rounded-full sm:rounded-none">
              <X className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>
            <div className="p-5 sm:p-8 md:p-12 overflow-y-auto custom-scrollbar h-full">
              <div className="text-center border-b border-white/10 pb-8 sm:pb-10 pt-4 sm:pt-0">
                <img src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png" alt="Yagibasan Capital Logo" className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 mx-auto object-contain mb-4 sm:mb-6 drop-shadow-[0_0_15px_rgba(224,147,122,0.3)]" />
                <h2 className="text-[#e0937a] text-xs sm:text-sm font-bold tracking-[0.2em] uppercase mb-2">Yagibasan Capital Premium</h2>
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold font-serif-elegant text-[#efe7dd] mb-3 sm:mb-4">Werte für Generationen</h3>
                <p className="text-gray-400 font-light text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                  Der geschlossene Bereich für deinen strategischen Vermögensaufbau – fundiert, transparent und auf Augenhöhe.
                </p>
              </div>
              
              <div className="space-y-6 sm:space-y-8 bg-[#1a1a1a] p-5 sm:p-8 rounded-xl border border-white/5 mt-8 sm:mt-10">
                <h4 className="text-lg sm:text-xl font-bold text-[#e0937a] border-b border-[#e0937a]/20 pb-2 sm:pb-3">Deine Vorteile</h4>
                <ul className="space-y-4 sm:space-y-5">
                  <li className="flex items-start gap-3 sm:gap-4">
                    <Check className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] flex-shrink-0 mt-0.5" />
                    <span className="text-[#efe7dd] text-sm sm:text-base font-light leading-relaxed">Exklusiver Zugang zu allen Premium-Artikeln</span>
                  </li>
                  <li className="flex items-start gap-3 sm:gap-4">
                    <Check className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] flex-shrink-0 mt-0.5" />
                    <span className="text-[#efe7dd] text-sm sm:text-base font-light leading-relaxed">Transparenter Dividendenkalender & Depot-Updates</span>
                  </li>
                  <li className="flex items-start gap-3 sm:gap-4">
                    <Check className="w-5 h-5 sm:w-6 sm:h-6 text-[#e0937a] flex-shrink-0 mt-0.5" />
                    <span className="text-[#efe7dd] text-sm sm:text-base font-light leading-relaxed">Fundierte Aktien-Analysen und klare Strategien</span>
                  </li>
                </ul>
              </div>
              
              <div className="pt-8 sm:pt-10 flex flex-col items-center justify-center">
                <div className="mb-6 sm:mb-8 text-center">
                  {!isYearly ? (
                    <div className="text-3xl sm:text-4xl font-bold text-[#efe7dd]">
                      20,00 € <span className="text-base sm:text-lg text-gray-400 font-light">/ Monat</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="text-3xl sm:text-4xl font-bold text-[#efe7dd]">
                        200,00 € <span className="text-base sm:text-lg text-gray-400 font-light">/ Jahr</span>
                      </div>
                      <span className="bg-[#e0937a]/10 text-[#e0937a] border border-[#e0937a]/30 px-3 py-1 rounded text-[10px] sm:text-xs font-bold uppercase tracking-widest shadow-[0_0_10px_rgba(224,147,122,0.1)]">
                        2 Monate geschenkt
                      </span>
                    </div>
                  )}
                </div>

                <a
                  href={isYearly ? "https://buy.stripe.com/eVqcN5eHG6ZS1J8a337ok02" : "https://buy.stripe.com/00w5kDeHG1FyfzYfnn7ok01"}
                  className="group flex items-center justify-center gap-2 sm:gap-3 font-bold px-6 sm:px-12 py-4 sm:py-5 rounded-sm transition-all duration-300 w-full sm:w-auto text-sm sm:text-base bg-[#e0937a] text-[#1a1a1a] hover:bg-[#efe7dd] hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(224,147,122,0.6)]"
                >
                  <Lock className="w-5 h-5 sm:w-6 sm:h-6" /> Zahlungspflichtig bestellen
                </a>
                
                <p className="text-gray-500 text-[10px] sm:text-xs mt-4 font-light text-center leading-relaxed">
                  Du wirst zur sicheren Zahlung über Stripe weitergeleitet.<br/>
                  {isYearly ? "Gewähltes Intervall: Jährlich" : "Gewähltes Intervall: Monatlich"}
                  <span className="block mt-2 text-gray-600">Keine Mindestlaufzeit. Jederzeit mit einem Klick kündbar.</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* YAGIBASAN COOKIE-BANNER */}
      {showCookieBanner && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Cookie-Einstellungen"
          className="fixed bottom-3 left-3 right-3 sm:bottom-6 sm:right-6 sm:left-auto z-[190] w-auto sm:w-full sm:max-w-lg max-h-[85vh] overflow-y-auto bg-[#111111]/95 backdrop-blur-xl border border-[#e0937a]/40 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(224,147,122,0.15)] p-5 sm:p-6 text-[#efe7dd]"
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
              {/* Technisch notwendig */}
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

              {/* Funktional */}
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

              {/* Marketing & Externe Inhalte */}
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

          {/* Gleichwertige Haupt-Buttons */}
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
      )}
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
