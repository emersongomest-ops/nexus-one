"use client";

import { usePrefs } from "@/components/PrefsProvider";

/** R6-03 — currency conversion tip only where money is shown (not global chrome). */
export function CurrencyConversionHint() {
  const { currencyConversionHint } = usePrefs();
  if (!currencyConversionHint) {
    return null;
  }

  return (
    <p
      className="nx-currency-hint"
      data-testid="currency-conversion-hint"
      role="status"
    >
      {currencyConversionHint}
    </p>
  );
}
