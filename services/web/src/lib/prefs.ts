export type Locale = "pt-BR" | "en" | "es";
export type CurrencyCode = "BRL" | "USD" | "EUR";

const LOCALE_KEY = "nx_locale";
const CURRENCY_KEY = "nx_currency";

export const LOCALES: Locale[] = ["pt-BR", "en", "es"];
export const CURRENCIES: CurrencyCode[] = ["BRL", "USD", "EUR"];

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
