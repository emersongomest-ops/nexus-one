"use client";

import { usePrefs } from "@/components/PrefsProvider";
import {
  CURRENCIES,
  CURRENCY_SYMBOLS,
  LOCALES,
  THEMES,
  type CurrencyCode,
  type Locale,
  type ThemeMode,
} from "@/lib/prefs";

const localeLabels: Record<Locale, string> = {
  "pt-BR": "PT",
  en: "EN",
  es: "ES",
};

export function PrefsControls({ compact = false }: { compact?: boolean }) {
  const { locale, currency, theme, setLocale, setCurrency, setTheme, t } =
    usePrefs();

  return (
    <div className={compact ? "nx-prefs nx-prefs--compact" : "nx-prefs"}>
      <label className="nx-prefs__group">
        <span className="nx-prefs__label">{t.localeLabel}</span>
        <select
          className="nx-select"
          value={locale}
          onChange={(e) => setLocale(e.target.value as Locale)}
          aria-label={t.localeLabel}
        >
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {localeLabels[code]}
            </option>
          ))}
        </select>
      </label>
      <label className="nx-prefs__group">
        <span className="nx-prefs__label">{t.themeLabel}</span>
        <select
          className="nx-select"
          value={theme}
          onChange={(e) => setTheme(e.target.value as ThemeMode)}
          aria-label={t.themeLabel}
        >
          {THEMES.map((mode) => (
            <option key={mode} value={mode}>
              {mode === "light" ? t.themeLight : t.themeDark}
            </option>
          ))}
        </select>
      </label>
      <label className="nx-prefs__group">
        <span className="nx-prefs__label">{t.currencyLabel}</span>
        <select
          className="nx-select"
          value={currency}
          onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          aria-label={t.currencyLabel}
        >
          {CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {CURRENCY_SYMBOLS[code]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
