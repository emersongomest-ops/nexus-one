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
import { dictionaries, type Messages } from "@/lib/i18n";
import {
  applyTheme,
  formatMoney,
  getCurrency,
  getLocale,
  getTheme,
  setCurrency as persistCurrency,
  setLocale as persistLocale,
  setTheme as persistTheme,
  type CurrencyCode,
  type Locale,
  type ThemeMode,
} from "@/lib/prefs";

type PrefsContextValue = {
  locale: Locale;
  currency: CurrencyCode;
  theme: ThemeMode;
  t: Messages;
  setLocale: (locale: Locale) => void;
  setCurrency: (code: CurrencyCode) => void;
  setTheme: (theme: ThemeMode) => void;
  money: (amountMinor: number) => string;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("pt-BR");
  const [currency, setCurrencyState] = useState<CurrencyCode>("BRL");
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const nextLocale = getLocale();
    const nextCurrency = getCurrency();
    const nextTheme = getTheme();
    setLocaleState(nextLocale);
    setCurrencyState(nextCurrency);
    setThemeState(nextTheme);
    applyTheme(nextTheme);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
  }, [locale, ready]);

  const setLocale = useCallback((next: Locale) => {
    persistLocale(next);
    setLocaleState(next);
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    persistCurrency(next);
    setCurrencyState(next);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    persistTheme(next);
    applyTheme(next);
    setThemeState(next);
  }, []);

  const value = useMemo<PrefsContextValue>(
    () => ({
      locale,
      currency,
      theme,
      t: dictionaries[locale],
      setLocale,
      setCurrency,
      setTheme,
      money: (amountMinor: number) => formatMoney(amountMinor, currency, locale),
    }),
    [locale, currency, theme, setLocale, setCurrency, setTheme],
  );

  return (
    <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
  );
}

export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) {
    throw new Error("usePrefs must be used within PrefsProvider");
  }
  return ctx;
}
