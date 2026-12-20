"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_LOCALE,
  getUiText,
  isLocale,
  LOCALE_STORAGE_KEY,
  type Locale,
  type UiText,
} from "@/lib/localization";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  ui: UiText;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);
const FORCED_LOCALE_ATTR = "data-forced-locale";

function readStoredLocale(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }

  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return stored && isLocale(stored) ? stored : DEFAULT_LOCALE;
}

export function LocaleProvider({
  children,
  forcedLocale,
}: {
  children: ReactNode;
  forcedLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    forcedLocale ?? (typeof window === "undefined" ? DEFAULT_LOCALE : readStoredLocale()),
  );
  const activeLocale = forcedLocale ?? locale;

  useEffect(() => {
    if (forcedLocale) {
      document.documentElement.setAttribute(FORCED_LOCALE_ATTR, forcedLocale);
      document.documentElement.lang = forcedLocale;
      return () => {
        document.documentElement.removeAttribute(FORCED_LOCALE_ATTR);
        document.documentElement.lang = readStoredLocale();
      };
    }

    const locked = document.documentElement.getAttribute(FORCED_LOCALE_ATTR);
    document.documentElement.lang = locked && isLocale(locked) ? locked : activeLocale;
    window.localStorage.setItem(LOCALE_STORAGE_KEY, activeLocale);
  }, [activeLocale, forcedLocale]);

  const setLocale = useCallback((next: Locale) => {
    if (forcedLocale) {
      return;
    }
    setLocaleState(next);
  }, [forcedLocale]);

  const value = useMemo(
    () => ({
      locale: activeLocale,
      setLocale,
      ui: getUiText(activeLocale),
    }),
    [activeLocale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return context;
}
