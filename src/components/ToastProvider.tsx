import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Check, AlertTriangle, X } from 'lucide-react';

export interface ToastOptions {
  message: string;
  tone?: 'default' | 'positive' | 'error';
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  showToast: (opts: ToastOptions) => void;
  dismissToast: () => void;
}

const TOAST_EVENT_NAME = 'yc:show-toast';

export function emitGlobalToast(opts: ToastOptions): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ToastOptions>(TOAST_EVENT_NAME, { detail: opts }));
  }
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
  dismissToast: () => undefined,
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [pwaBannerVisible, setPwaBannerVisible] = useState(false);
  const timerRef = useRef<number | null>(null);
  const idRef = useRef(0);

  const dismissToast = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((opts: ToastOptions) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    idRef.current += 1;
    const next: ToastItem = {
      id: idRef.current,
      tone: 'default',
      ...opts,
    };
    setToast(next);
    const duration =
      opts.durationMs ?? (opts.actionLabel && opts.onAction ? 9000 : 3500);
    timerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === next.id ? null : curr));
      timerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    const onGlobalToast = (ev: Event) => {
      const detail = (ev as CustomEvent<ToastOptions>).detail;
      if (detail && detail.message) showToast(detail);
    };
    window.addEventListener(TOAST_EVENT_NAME, onGlobalToast);
    return () => {
      window.removeEventListener(TOAST_EVENT_NAME, onGlobalToast);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [showToast]);

  // Beobachtet, ob die InstallAppPrompt-Leiste sichtbar ist, damit Toasts sauber ausweichen
  useEffect(() => {
    const syncFlag = () => {
      setPwaBannerVisible(
        document.documentElement.getAttribute('data-yc-pwa-banner-visible') === 'true'
      );
    };
    syncFlag();
    const obs = new MutationObserver(syncFlag);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-yc-pwa-banner-visible'],
    });
    return () => obs.disconnect();
  }, []);

  const bottomClass = pwaBannerVisible
    ? 'bottom-[calc(var(--yc-mobile-nav-h,64px)_+_max(0.55rem,env(safe-area-inset-bottom))_+_128px)] lg:bottom-[86px]'
    : 'bottom-[calc(var(--yc-mobile-nav-h,64px)_+_max(0.55rem,env(safe-area-inset-bottom))_+_12px)] lg:bottom-5';

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-yc-toast="true"
          className={`wb-no-print print:hidden pointer-events-none fixed left-0 right-0 z-[80] flex justify-center px-3 lg:left-[260px] lg:px-6 transition-[bottom] duration-200 motion-reduce:transition-none ${bottomClass}`}
        >
          <div className="pointer-events-auto yc-tab-enter inline-flex max-w-[min(560px,100%)] items-center gap-2.5 rounded-xl border border-[#e0937a]/20 bg-[#181311]/[0.97] px-3.5 py-2.5 text-xs text-[#f4ede3] shadow-[0_14px_38px_rgba(0,0,0,0.62)] backdrop-blur-md">
            {toast.tone === 'positive' && (
              <Check className="h-3.5 w-3.5 shrink-0 text-[#6fb896]" />
            )}
            {toast.tone === 'error' && (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#d97777]" />
            )}
            <span className="leading-snug">{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.onAction;
                  dismissToast();
                  if (fn) fn();
                }}
                className="ml-1 shrink-0 rounded-md border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2 py-1 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 whitespace-nowrap"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Meldung schließen"
              className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#b8aea5] hover:bg-white/[0.08] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};
