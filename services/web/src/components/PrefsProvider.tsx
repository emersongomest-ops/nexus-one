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
  CANONICAL_STORE_CURRENCY,
  LAB_FX_QUOTES,
  convertMoneyMinor,
  formatFxAsOfStamp,
  latestFxAsOf,
  type FxQuote,
} from "@/lib/fxQuotes";
import {
  applyTheme,
  formatMoney,
  getCurrency,
  getLocale,
  getTheme,
  getNavLayout,
  parseCurrencyCode,
  setCurrency as persistCurrency,
  setLocale as persistLocale,
  setTheme as persistTheme,
  setNavLayout as persistNavLayout,
  type CurrencyCode,
  type Locale,
  type NavLayout,
  type ThemeMode,
} from "@/lib/prefs";

type PrefsContextValue = {
  locale: Locale;
  currency: CurrencyCode;
  theme: ThemeMode;
  navLayout: NavLayout;
  t: Messages;
  setLocale: (locale: Locale) => void;
  setCurrency: (code: CurrencyCode) => void;
  setTheme: (theme: ThemeMode) => void;
  setNavLayout: (layout: NavLayout) => void;
  /** Display amount; converts from stored currency via FX when needed. */
  money: (amountMinor: number, storedCurrency?: CurrencyCode | string) => string;
  fxQuotes: FxQuote[];
  fxSource: "lab" | "live";
  /** Non-null when display currency differs from a typical stored currency. */
  currencyConversionHint: string | null;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

const FX_POLL_MS = 5 * 60_000;

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("pt-BR");
  const [currency, setCurrencyState] = useState<CurrencyCode>("BRL");
  const [theme, setThemeState] = useState<ThemeMode>("mixed");
  const [navLayout, setNavLayoutState] = useState<NavLayout>("vertical");
  const [ready, setReady] = useState(false);
  const [fxQuotes, setFxQuotes] = useState<FxQuote[]>(LAB_FX_QUOTES);
  const [fxSource, setFxSource] = useState<"lab" | "live">("lab");

  useEffect(() => {
    const nextLocale = getLocale();
    const nextCurrency = getCurrency();
    const nextTheme = getTheme();
    const nextNavLayout = getNavLayout();
    setLocaleState(nextLocale);
    setCurrencyState(nextCurrency);
    setThemeState(nextTheme);
    setNavLayoutState(nextNavLayout);
    applyTheme(nextTheme);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
  }, [locale, ready]);

  const loadFx = useCallback(async () => {
    try {
      const res = await fetch("/api/fx/quotes", { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as {
        source?: string;
        quotes?: FxQuote[];
      };
      if (Array.isArray(body.quotes) && body.quotes.length > 0) {
        setFxQuotes(body.quotes);
        setFxSource(body.source === "live" ? "live" : "lab");
      }
    } catch {
      /* keep last / lab */
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    void loadFx();
    const timer = window.setInterval(() => void loadFx(), FX_POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadFx, ready]);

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

  const setNavLayout = useCallback((next: NavLayout) => {
    persistNavLayout(next);
    setNavLayoutState(next);
  }, []);

  const money = useCallback(
    (amountMinor: number, storedCurrency?: CurrencyCode | string) => {
      const stored = parseCurrencyCode(
        storedCurrency ?? CANONICAL_STORE_CURRENCY,
      );
      if (stored === currency) {
        return formatMoney(amountMinor, currency, locale);
      }
      const converted = convertMoneyMinor(
        amountMinor,
        stored,
        currency,
        fxQuotes,
      );
      if (converted == null) {
        return formatMoney(amountMinor, stored, locale);
      }
      return formatMoney(converted, currency, locale);
    },
    [currency, locale, fxQuotes],
  );

  const currencyConversionHint = useMemo(() => {
    if (currency === CANONICAL_STORE_CURRENCY) return null;
    const asOf = latestFxAsOf(fxQuotes);
    const when = asOf ? formatFxAsOfStamp(asOf, locale) : "—";
    const dict = dictionaries[locale];
    const storedName = dict.currencyNameBRL;
    const displayName =
      currency === "USD"
        ? dict.currencyNameUSD
        : currency === "EUR"
          ? dict.currencyNameEUR
          : dict.currencyNameBRL;
    return dict.currencyConversionHint
      .replace("{stored}", storedName)
      .replace("{display}", displayName)
      .replace("{when}", when);
  }, [currency, fxQuotes, locale]);

  const value = useMemo<PrefsContextValue>(
    () => ({
      locale,
      currency,
      theme,
      navLayout,
      t: dictionaries[locale],
      setLocale,
      setCurrency,
      setTheme,
      setNavLayout,
      money,
      fxQuotes,
      fxSource,
      currencyConversionHint,
    }),
    [
      locale,
      currency,
      theme,
      navLayout,
      setLocale,
      setCurrency,
      setTheme,
      setNavLayout,
      money,
      fxQuotes,
      fxSource,
      currencyConversionHint,
    ],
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
