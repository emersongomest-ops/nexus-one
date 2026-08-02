/** Lab FX quotes for footer (ADR-NX-018). Money int + decimals — ADR-NX-001. */

export type FxQuote = {
  pair: string;
  /** Integer rate scaled by 10^decimals (e.g. 54200 + decimals 4 → 5.4200). */
  rate_minor: number;
  decimals: number;
  as_of: string;
};

export const LAB_FX_QUOTES: FxQuote[] = [
  {
    pair: "USD/BRL",
    rate_minor: 54200,
    decimals: 4,
    as_of: "2026-08-02T12:00:00.000Z",
  },
  {
    pair: "EUR/BRL",
    rate_minor: 59150,
    decimals: 4,
    as_of: "2026-08-02T12:00:00.000Z",
  },
];

export function formatFxRate(quote: FxQuote, locale: string): string {
  const value = quote.rate_minor / 10 ** quote.decimals;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: Math.min(4, quote.decimals),
    maximumFractionDigits: quote.decimals,
  }).format(value);
}
