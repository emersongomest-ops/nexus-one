"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  applyTheme,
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

function themeLabel(
  mode: ThemeMode,
  t: { themeLight: string; themeDark: string; themeMixed: string },
): string {
  if (mode === "light") return t.themeLight;
  if (mode === "dark") return t.themeDark;
  return t.themeMixed;
}

function ThemeSwatch({ mode }: { mode: ThemeMode }) {
  return (
    <span className="nx-theme-swatch" data-preview={mode} aria-hidden>
      <span className="nx-theme-swatch__brand" />
      <span className="nx-theme-swatch__pane">
        <span className="nx-theme-swatch__line" />
        <span className="nx-theme-swatch__line nx-theme-swatch__line--short" />
        <span className="nx-theme-swatch__btn" />
      </span>
    </span>
  );
}

function ThemePicker() {
  const { theme, setTheme, t } = usePrefs();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        applyTheme(theme);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        applyTheme(theme);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, theme]);

  function preview(mode: ThemeMode) {
    applyTheme(mode);
  }

  function restore() {
    applyTheme(theme);
  }

  function choose(mode: ThemeMode) {
    setTheme(mode);
    setOpen(false);
  }

  return (
    <div className="nx-prefs__group nx-theme-picker" ref={rootRef}>
      <span className="nx-prefs__label" id={`${listId}-label`}>
        {t.themeLabel}
      </span>
      <button
        type="button"
        className="nx-select nx-theme-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${listId}-label`}
        onClick={() => {
          setOpen((v) => {
            if (v) applyTheme(theme);
            return !v;
          });
        }}
      >
        <ThemeSwatch mode={theme} />
        <span>{themeLabel(theme, t)}</span>
      </button>
      {open ? (
        <ul
          id={listId}
          className="nx-theme-menu"
          role="listbox"
          aria-labelledby={`${listId}-label`}
        >
          {THEMES.map((mode) => (
            <li key={mode} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={theme === mode}
                className="nx-theme-option"
                data-active={theme === mode}
                onMouseEnter={() => preview(mode)}
                onFocus={() => preview(mode)}
                onMouseLeave={restore}
                onBlur={restore}
                onClick={() => choose(mode)}
              >
                <ThemeSwatch mode={mode} />
                <span className="nx-theme-option__copy">
                  <span className="nx-theme-option__name">
                    {themeLabel(mode, t)}
                  </span>
                  <span className="nx-theme-option__hint">{t.themePreviewHint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function PrefsControls({ compact = false }: { compact?: boolean }) {
  const { locale, currency, setLocale, setCurrency, t } = usePrefs();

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
      <ThemePicker />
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
