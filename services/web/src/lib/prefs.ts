export type Locale = "pt-BR" | "en" | "es";
export type CurrencyCode = "BRL" | "USD" | "EUR";
export type ThemeMode = "light" | "dark" | "mixed";
export type NavLayout = "vertical" | "horizontal";

const LOCALE_KEY = "nx_locale";
const CURRENCY_KEY = "nx_currency";
const THEME_KEY = "nx_theme";
const NAV_LAYOUT_KEY = "nx_nav_layout";

export const LOCALES: Locale[] = ["pt-BR", "en", "es"];
export const CURRENCIES: CurrencyCode[] = ["BRL", "USD", "EUR"];
export const THEMES: ThemeMode[] = ["mixed", "light", "dark"];
export const NAV_LAYOUTS: NavLayout[] = ["vertical", "horizontal"];

/** Símbolos de exibição (bandeira fica no SVG do picker). */
export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  BRL: "R$",
  USD: "US$",
  EUR: "€",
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

export function getNavLayout(): NavLayout {
  if (typeof window === "undefined") return "vertical";
  const raw = window.localStorage.getItem(NAV_LAYOUT_KEY);
  return NAV_LAYOUTS.includes(raw as NavLayout) ? (raw as NavLayout) : "vertical";
}

export function setNavLayout(layout: NavLayout): void {
  window.localStorage.setItem(NAV_LAYOUT_KEY, layout);
}

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme;
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode,
  locale: Locale,
): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(whole);
  const sep = locale.startsWith("en") ? "." : ",";
  return `${negative ? "-" : ""}${CURRENCY_SYMBOLS[currency]}${grouped}${sep}${frac}`;
}

export function parseCurrencyCode(raw: string | null | undefined): CurrencyCode {
  if (raw && CURRENCIES.includes(raw as CurrencyCode)) {
    return raw as CurrencyCode;
  }
  return "BRL";
}
