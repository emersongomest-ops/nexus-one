export type Locale = "pt-BR" | "en" | "es";
export type CurrencyCode = "BRL" | "USD" | "EUR";
export type ThemeMode = "light" | "dark" | "mixed";

const LOCALE_KEY = "nx_locale";
const CURRENCY_KEY = "nx_currency";
const THEME_KEY = "nx_theme";

export const LOCALES: Locale[] = ["pt-BR", "en", "es"];
export const CURRENCIES: CurrencyCode[] = ["BRL", "USD", "EUR"];
export const THEMES: ThemeMode[] = ["mixed", "light", "dark"];

/** Rótulos de exibição no seletor (valor interno continua ISO). */
export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  BRL: "🇧🇷 R$",
  USD: "🇺🇸 US$",
  EUR: "🇪🇺 €",
};

export function getLocale(): Locale {
  if (typeof window === "undefined") return "pt-BR";
  const raw = window.localStorage.getItem(LOCALE_KEY);
  return LOCALES.includes(raw as Locale) ? (raw as Locale) : "pt-BR";
}

export function setLocale(locale: Locale): void {
  window.localStorage.setItem(LOCALE_KEY, locale);
}

export function getCurrency(): CurrencyCode {
  if (typeof window === "undefined") return "BRL";
  const raw = window.localStorage.getItem(CURRENCY_KEY);
  return CURRENCIES.includes(raw as CurrencyCode)
    ? (raw as CurrencyCode)
    : "BRL";
}

export function setCurrency(code: CurrencyCode): void {
  window.localStorage.setItem(CURRENCY_KEY, code);
}

export function getTheme(): ThemeMode {
  if (typeof window === "undefined") return "mixed";
  const raw = window.localStorage.getItem(THEME_KEY);
  return THEMES.includes(raw as ThemeMode) ? (raw as ThemeMode) : "mixed";
}

export function setTheme(theme: ThemeMode): void {
  window.localStorage.setItem(THEME_KEY, theme);
}

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme;
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode,
  locale: Locale,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}
