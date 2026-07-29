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
  formatMoney,
  getCurrency,
  getLocale,
  setCurrency as persistCurrency,
  setLocale as persistLocale,
  type CurrencyCode,
  type Locale,
} from "@/lib/prefs";

type PrefsContextValue = {
  locale: Locale;
  currency: CurrencyCode;
  t: Messages;
  setLocale: (locale: Locale) => void;
  setCurrency: (code: CurrencyCode) => void;
  money: (amountMinor: number) => string;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("pt-BR");
  const [currency, setCurrencyState] = useState<CurrencyCode>("BRL");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLocaleState(getLocale());
    setCurrencyState(getCurrency());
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

  const value = useMemo<PrefsContextValue>(
    () => ({
      locale,
      currency,
      t: dictionaries[locale],
      setLocale,
      setCurrency,
      money: (amountMinor: number) => formatMoney(amountMinor, currency, locale),
    }),
    [locale, currency, setLocale, setCurrency],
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
