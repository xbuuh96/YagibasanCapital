import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { emitGlobalToast } from './ToastProvider';

const DISMISS_STORAGE_KEY = 'yc_pwa_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000; // 30 Tage Pause
const OPEN_EVENT_NAME = 'yc:open-install-app-guide';
const OPEN_BACKUP_EVENT_NAME = 'yc:open-backup-modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Öffnet das App-Install-Anleitungs-Sheet jederzeit manuell (z. B. aus Menü/Footer). */
export function openInstallAppGuide(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT_NAME));
  }
}

/** Signalisiert der App, das Backup-Modal zu öffnen (z. B. aus dem iOS-Speicherhinweis). */
export function emitOpenBackupModal(mode: 'overview' | 'import' = 'overview'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(OPEN_BACKUP_EVENT_NAME, { detail: { mode } })
    );
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

function isDismissedRecently(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0) return false;
    return Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function detectPlatform(): {
  os: 'ios' | 'android';
  inAppBrowser: boolean;
} {
  if (typeof window === 'undefined') {
    return { os: 'ios', inAppBrowser: false };
  }
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  const inAppBrowser = /Instagram|FBAN|FBAV|TikTok|BytedanceWebview|musical_ly/i.test(
    ua
  );
  return {
    os: isIos ? 'ios' : 'android',
    inAppBrowser,
  };
}

function getQrTargetInfo(): { url: string; isLiveFallback: boolean } {
  if (typeof window === 'undefined') {
    return { url: 'https://yagibasan-capital.de', isLiveFallback: true };
  }
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
    return { url: 'https://yagibasan-capital.de', isLiveFallback: true };
  }
  return { url: window.location.origin, isLiveFallback: false };
}

function requestPersistentStorageSilent(): void {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      navigator.storage.persist().catch(() => undefined);
    }
  } catch {
    // Silent fallback
  }
}

const ICON_GRADIENT_STYLE: React.CSSProperties = {
  background:
    'radial-gradient(ellipse 105% 105% at 0% 0%, #33211a 0%, #1d1411 45%, #0e0c0b 100%)',
};

export interface InstallAppPromptProps {
  /** Wenn true, wird die Desktop-Hinweiszeile mittig über der rechten Content-Fläche (rechts der Sidebar) zentriert. */
  hasSidebar?: boolean;
}

export const InstallAppPrompt: React.FC<InstallAppPromptProps> = ({
  hasSidebar = false,
}) => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [platform] = useState<{ os: 'ios' | 'android'; inAppBrowser: boolean }>(
    detectPlatform
  );
  const [guideTab, setGuideTab] = useState<'ios' | 'android'>(platform.os);
  const [installed, setInstalled] = useState<boolean>(isStandaloneMode);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [qrInfo] = useState(getQrTargetInfo);

  const bannerActuallyVisible = showBanner && !installed && !isGuideOpen;

  // Stilles persistent storage anfordern (ohne UI-Störung)
  useEffect(() => {
    requestPersistentStorageSilent();
  }, []);

  // Flag für ToastProvider, damit Toasts sauber über der Hinweiszeile ausweichen
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (bannerActuallyVisible) {
      document.documentElement.setAttribute('data-yc-pwa-banner-visible', 'true');
    } else {
      document.documentElement.removeAttribute('data-yc-pwa-banner-visible');
    }
    return () => {
      document.documentElement.removeAttribute('data-yc-pwa-banner-visible');
    };
  }, [bannerActuallyVisible]);

  useEffect(() => {
    const handleBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      setDeferredPrompt(ev as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstalled(true);
      setShowBanner(false);
      setIsGuideOpen(false);
      setDeferredPrompt(null);
      requestPersistentStorageSilent();
    };
    const handleManualOpen = () => {
      setGuideTab(detectPlatform().os);
      setIsGuideOpen(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(OPEN_EVENT_NAME, handleManualOpen);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(OPEN_EVENT_NAME, handleManualOpen);
    };
  }, []);

  // Erst nach ~3,5 Sekunden ruhig einblenden (niemals bei Sekunde 0, niemals wenn installiert/dismissed)
  useEffect(() => {
    if (installed || isDismissedRecently()) return;
    const timer = window.setTimeout(() => {
      setShowBanner(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [installed]);

  // Body-Scroll-Lock & Escape für das Erklär-Sheet
  useEffect(() => {
    if (!isGuideOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isGuideOpen]);

  const handleDismissBanner = () => {
    setShowBanner(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const handleNativeInstall = async () => {
    if (!deferredPrompt) {
      setGuideTab(platform.os);
      setIsGuideOpen(true);
      return;
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setShowBanner(false);
        setIsGuideOpen(false);
        requestPersistentStorageSilent();
      }
      setDeferredPrompt(null);
    } catch {
      setGuideTab(platform.os);
      setIsGuideOpen(true);
    }
  };

  const handleCopyQrUrl = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(qrInfo.url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = qrInfo.url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedLink(true);
      emitGlobalToast({
        message: 'Link in die Zwischenablage kopiert.',
        tone: 'positive',
        durationMs: 2600,
      });
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      emitGlobalToast({
        message: 'Link konnte nicht kopiert werden.',
        tone: 'error',
        durationMs: 2800,
      });
    }
  };

  const wrapperOffsetClass = hasSidebar
    ? 'lg:left-[292px] xl:left-[300px] lg:right-0 lg:bottom-5 lg:px-6'
    : 'lg:left-0 lg:right-0 lg:bottom-5 lg:px-6';

  return (
    <>
      {/* Dezenter Banner: über der mobilen Bottom-Bar, mittig über der Content-Fläche auf Desktop */}
      {bannerActuallyVisible && (
        <div
          className={`wb-no-print print:hidden pointer-events-none fixed left-0 right-0 z-30 bottom-[calc(var(--yc-mobile-nav-h,64px)_+_max(0.55rem,env(safe-area-inset-bottom))_+_10px)] flex justify-center px-3 ${wrapperOffsetClass}`}
        >
          <aside
            data-pwa-banner="true"
            role="region"
            aria-label="Yagibasan Capital als App hinzufügen"
            className="pointer-events-auto relative w-full lg:w-auto lg:min-h-[52px] lg:max-w-[min(780px,100%)] rounded-2xl border border-[#e0937a]/20 bg-[#14100f]/95 backdrop-blur-md px-3.5 py-3 lg:px-4 lg:py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
          >
            {/* Desktop (≥1024px): schlanke, ruhige einzeilige Hinweiszeile */}
            <div className="hidden lg:flex items-center gap-3 min-h-[32px]">
              <div
                style={ICON_GRADIENT_STYLE}
                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e0937a]/20"
              >
                <img
                  src="/apple-touch-icon.png"
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="min-w-0 truncate text-[13px] leading-normal py-0.5">
                <strong className="font-semibold text-[#f4ede3]">
                  Yagibasan Capital als App
                </strong>
                <span className="mx-2 text-[#e0937a]/60">·</span>
                <span className="text-[#b8aea5]">
                  Für Desktop, iOS &amp; Android — als App installieren.
                </span>
              </p>
              <button
                type="button"
                onClick={
                  deferredPrompt
                    ? () => void handleNativeInstall()
                    : () => {
                        setGuideTab(platform.os);
                        setIsGuideOpen(true);
                      }
                }
                className="ml-2 inline-flex min-h-[32px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#e0937a] px-3 text-xs font-bold text-[#141414] hover:bg-[#f4ede3] transition cursor-pointer border-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{deferredPrompt ? 'Installieren' : "So geht's"}</span>
              </button>
              <button
                type="button"
                onClick={handleDismissBanner}
                aria-label="Hinweis schließen"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#b8aea5] hover:bg-white/[0.08] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mobil (<1024px): ruhige kompakte Karte über der Bottom-Bar */}
            <div className="lg:hidden">
              <div className="flex items-start gap-3">
                <div
                  style={ICON_GRADIENT_STYLE}
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e0937a]/20"
                >
                  <img
                    src="/apple-touch-icon.png"
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <p className="text-[13px] font-semibold text-[#f4ede3] leading-snug">
                    Yagibasan Capital als App
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#b8aea5]">
                    Für iOS &amp; Android — direkt zum Home-Bildschirm hinzufügen.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDismissBanner}
                  aria-label="Hinweis schließen"
                  className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#b8aea5] hover:bg-white/[0.08] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex items-center">
                <button
                  type="button"
                  onClick={
                    deferredPrompt
                      ? () => void handleNativeInstall()
                      : () => {
                          setGuideTab(platform.os);
                          setIsGuideOpen(true);
                        }
                  }
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#e0937a] px-3.5 text-xs font-bold text-[#141414] hover:bg-[#f4ede3] transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>{deferredPrompt ? 'Installieren' : "So geht's"}</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Erklär-Modal / Bottom-Sheet: Zum Home-Bildschirm hinzufügen + Desktop QR-Code */}
      {isGuideOpen && (
        <div className="wb-no-print print:hidden fixed inset-0 z-[70] flex items-end sm:items-center justify-center">
          <div
            aria-hidden="true"
            onClick={() => setIsGuideOpen(false)}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Zum Home-Bildschirm hinzufügen"
            data-pwa-guide-modal="true"
            className="relative z-10 w-full sm:max-w-md lg:max-w-[700px] max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-t border-x border-b-0 border-white/[0.08] sm:border sm:border-[#e0937a]/20 bg-[#14100f] text-[#f4ede3] p-5 sm:p-6 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] shadow-[0_24px_60px_rgba(0,0,0,0.82)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  style={ICON_GRADIENT_STYLE}
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e0937a]/20"
                >
                  <img
                    src="/apple-touch-icon.png"
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                    Als App nutzen
                  </p>
                  <h3 className="font-serif-elegant text-lg font-semibold text-[#f4ede3] leading-snug">
                    Zum Home-Bildschirm hinzufügen
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGuideOpen(false)}
                aria-label="Anleitung schließen"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#181311] text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {platform.inAppBrowser && (
              <div className="rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.10] px-3.5 py-2.5 text-xs leading-relaxed text-[#f4ede3]/90">
                Du bist gerade in einer App-Ansicht. Tippe auf das Menü (⋯ / ⋮) und wähle{' '}
                <strong>„Im Browser öffnen“</strong> (Safari bzw. Chrome), damit du die App hinzufügen kannst.
              </div>
            )}

            <div className="lg:grid lg:grid-cols-[1fr_212px] lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
              {/* Links: iOS / Android Anleitung */}
              <div className="space-y-4 min-w-0">
                <div
                  className="grid grid-cols-2 border-b border-white/[0.08]"
                  role="tablist"
                  aria-label="Betriebssystem wählen"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideTab === 'ios'}
                    onClick={() => setGuideTab('ios')}
                    className={`-mb-px min-h-[40px] border-b text-xs font-semibold transition cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                      guideTab === 'ios'
                        ? 'border-[#e0937a] text-[#f4ede3]'
                        : 'border-transparent text-[#8a817c] hover:text-[#f4ede3]'
                    }`}
                  >
                    iOS (Safari)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideTab === 'android'}
                    onClick={() => setGuideTab('android')}
                    className={`-mb-px min-h-[40px] border-b text-xs font-semibold transition cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                      guideTab === 'android'
                        ? 'border-[#e0937a] text-[#f4ede3]'
                        : 'border-transparent text-[#8a817c] hover:text-[#f4ede3]'
                    }`}
                  >
                    Android (Chrome)
                  </button>
                </div>

                {guideTab === 'ios' ? (
                  <div className="space-y-3.5">
                    <ol className="space-y-3 text-xs leading-relaxed text-[#b8aea5]">
                      <li className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/[0.15] text-[11px] font-bold text-[#e0937a]">
                          1
                        </span>
                        <span>
                          Unten auf das{' '}
                          <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-[#f4ede3]">
                            <Share className="inline h-3.5 w-3.5 text-[#e0937a]" />
                            Teilen-Symbol
                          </span>{' '}
                          tippen (je nach iOS-Version direkt in der Leiste oder unter ‚…‘).
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/[0.15] text-[11px] font-bold text-[#e0937a]">
                          2
                        </span>
                        <span>
                          Nach unten scrollen und{' '}
                          <strong className="text-[#f4ede3]">„Zum Home-Bildschirm“</strong>{' '}
                          wählen.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/[0.15] text-[11px] font-bold text-[#e0937a]">
                          3
                        </span>
                        <span>
                          Oben rechts auf <strong className="text-[#f4ede3]">„Hinzufügen“</strong>{' '}
                          tippen — fertig!
                        </span>
                      </li>
                    </ol>

                    {/* Ruhiger iOS-Speicherhinweis inkl. direktem Link ins Backup-Modal */}
                    <div className="rounded-xl border border-[#e0937a]/20 bg-[#181311] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#b8aea5] space-y-1.5">
                      <p>
                        <strong className="text-[#e0937a]">Hinweis für iPhone/iPad:</strong>{' '}
                        Safari trennt Browser-Tab und Home-Bildschirm-App (und kann Tabs nach ca. 7 Tagen Inaktivität leeren). Am besten zuerst zum Home-Bildschirm hinzufügen — oder deinen Stand per Backup (.json) einfach in die App übernehmen.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setIsGuideOpen(false);
                          emitOpenBackupModal('overview');
                        }}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#f4ede3] underline underline-offset-2 transition cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                      >
                        <Database className="h-3.5 w-3.5 shrink-0" />
                        <span>Backup (.json) öffnen →</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {deferredPrompt && (
                      <button
                        type="button"
                        onClick={() => void handleNativeInstall()}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#f4ede3] transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                      >
                        <Download className="h-4 w-4" />
                        <span>Jetzt installieren</span>
                      </button>
                    )}
                    <ol className="space-y-3 text-xs leading-relaxed text-[#b8aea5]">
                      <li className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/[0.15] text-[11px] font-bold text-[#e0937a]">
                          1
                        </span>
                        <span>
                          Oben rechts auf das{' '}
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#f4ede3]">
                            Menü (<MoreVertical className="inline h-3.5 w-3.5 text-[#e0937a]" />)
                          </span>{' '}
                          in Chrome, Edge oder Samsung Internet tippen.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e0937a]/[0.15] text-[11px] font-bold text-[#e0937a]">
                          2
                        </span>
                        <span>
                          <strong className="text-[#f4ede3]">„App installieren“</strong> bzw.{' '}
                          <strong className="text-[#f4ede3]">„Zum Startbildschirm hinzufügen“</strong>{' '}
                          wählen und bestätigen.
                        </span>
                      </li>
                    </ol>
                  </div>
                )}
              </div>

              {/* Rechts (nur Desktop ≥1024px): Lokaler QR-Code zum direkten Handy-Scan */}
              <div
                data-pwa-qr-card="true"
                className="hidden lg:flex flex-col items-center rounded-2xl border border-[#e0937a]/20 bg-[#181311] p-4 text-center space-y-2.5"
              >
                <div className="rounded-xl bg-[#f4ede3] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
                  <QRCodeSVG
                    value={qrInfo.url}
                    size={136}
                    bgColor="#f4ede3"
                    fgColor="#0e0c0b"
                    level="M"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#f4ede3] whitespace-nowrap">
                    Auf dem Handy öffnen
                  </p>
                  {qrInfo.isLiveFallback && (
                    <span className="inline-block rounded border border-[#e0937a]/35 bg-[#e0937a]/[0.10] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#e0937a] whitespace-nowrap">
                      Live-Domain
                    </span>
                  )}
                  <p className="text-[11px] leading-snug text-[#b8aea5]">
                    Kamera draufhalten — öffnet Yagibasan Capital direkt in Safari oder Chrome.
                  </p>
                </div>
                <button
                  type="button"
                  data-pwa-copy-link-btn="true"
                  onClick={() => void handleCopyQrUrl()}
                  className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#14100f] px-3 text-[11px] font-semibold text-[#f4ede3] hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#6fb896]" />
                      <span className="text-[#6fb896]">Kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#e0937a]" />
                      <span>Link kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="flex items-center gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-[#b8aea5]">
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
              <span>Kostenlos, ohne App Store — deine lokalen Daten bleiben im Browser erhalten.</span>
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallAppPrompt;
