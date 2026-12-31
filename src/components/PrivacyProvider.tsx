import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { emitGlobalToast } from './ToastProvider';

export const PRIVACY_STORAGE_KEY = 'yc_privacy_blur';

interface PrivacyContextValue {
  isPrivate: boolean;
  togglePrivacy: () => void;
  setPrivacy: (next: boolean) => void;
}

const PrivacyContext = createContext<PrivacyContextValue>({
  isPrivate: false,
  togglePrivacy: () => undefined,
  setPrivacy: () => undefined,
});

export function usePrivacy(): PrivacyContextValue {
  return useContext(PrivacyContext);
}

function readInitialPrivacy(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PRIVACY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isPrivate, setIsPrivate] = useState<boolean>(readInitialPrivacy);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isPrivate) {
      document.documentElement.setAttribute('data-privacy', 'true');
    } else {
      document.documentElement.removeAttribute('data-privacy');
    }
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, isPrivate ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }, [isPrivate]);

  const setPrivacy = useCallback((next: boolean) => {
    setIsPrivate(next);
    emitGlobalToast({
      message: next ? 'Beträge ausgeblendet' : 'Beträge wieder sichtbar',
      tone: 'default',
      durationMs: 2600,
    });
  }, []);

  const togglePrivacy = useCallback(() => {
    setIsPrivate((prev) => {
      const next = !prev;
      emitGlobalToast({
        message: next ? 'Beträge ausgeblendet' : 'Beträge wieder sichtbar',
        tone: 'default',
        durationMs: 2600,
      });
      return next;
    });
  }, []);

  return (
    <PrivacyContext.Provider value={{ isPrivate, togglePrivacy, setPrivacy }}>
      {children}
    </PrivacyContext.Provider>
  );
};
