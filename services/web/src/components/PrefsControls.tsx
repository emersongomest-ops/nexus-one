"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  applyTheme,
  CURRENCIES,
  CURRENCY_SYMBOLS,
  LOCALES,
  NAV_LAYOUTS,
  THEMES,
  type CurrencyCode,
  type Locale,
  type NavLayout,
  type ThemeMode,
} from "@/lib/prefs";

const localeLabels: Record<Locale, string> = {
  "pt-BR": "PT",
  en: "EN",
  es: "ES",
};

type PrefKey = "locale" | "theme" | "currency" | "navLayout" | null;

function navLayoutLabel(
  layout: NavLayout,
  t: { navLayoutVertical: string; navLayoutHorizontal: string },
): string {
  return layout === "horizontal" ? t.navLayoutHorizontal : t.navLayoutVertical;
}

function themeLabel(
  mode: ThemeMode,
  t: { themeLight: string; themeDark: string; themeMixed: string },
): string {
  if (mode === "light") return t.themeLight;
  if (mode === "dark") return t.themeDark;
  return t.themeMixed;
}

function FlagIcon({ kind }: { kind: Locale | CurrencyCode }) {
  if (kind === "pt-BR" || kind === "BRL") {
    return (
      <svg className="nx-flag" viewBox="0 0 20 14" aria-hidden>
        <rect width="20" height="14" fill="#009b3a" />
        <path d="M10 1.2 18.2 7 10 12.8 1.8 7Z" fill="#ffdf00" />
        <circle cx="10" cy="7" r="2.4" fill="#002776" />
      </svg>
    );
  }
  if (kind === "en" || kind === "USD") {
    return (
      <svg className="nx-flag" viewBox="0 0 20 14" aria-hidden>
        <rect width="20" height="14" fill="#b22234" />
        <rect y="1.55" width="20" height="1.55" fill="#fff" />
        <rect y="4.65" width="20" height="1.55" fill="#fff" />
        <rect y="7.75" width="20" height="1.55" fill="#fff" />
        <rect y="10.85" width="20" height="1.55" fill="#fff" />
        <rect width="8.2" height="7.5" fill="#3c3b6e" />
      </svg>
    );
  }
  if (kind === "es") {
    return (
      <svg className="nx-flag" viewBox="0 0 20 14" aria-hidden>
        <rect width="20" height="14" fill="#aa151b" />
        <rect y="3.5" width="20" height="7" fill="#f1bf00" />
      </svg>
    );
  }
  return (
    <svg className="nx-flag" viewBox="0 0 20 14" aria-hidden>
      <rect width="20" height="14" fill="#003399" />
      <g fill="#ffcc00">
        <circle cx="10" cy="3.2" r="0.55" />
        <circle cx="12.4" cy="3.9" r="0.55" />
        <circle cx="13.8" cy="5.8" r="0.55" />
        <circle cx="13.8" cy="8.2" r="0.55" />
        <circle cx="12.4" cy="10.1" r="0.55" />
        <circle cx="10" cy="10.8" r="0.55" />
        <circle cx="7.6" cy="10.1" r="0.55" />
        <circle cx="6.2" cy="8.2" r="0.55" />
        <circle cx="6.2" cy="5.8" r="0.55" />
        <circle cx="7.6" cy="3.9" r="0.55" />
      </g>
    </svg>
  );
}

function NavLayoutIcon({ layout }: { layout: NavLayout }) {
  if (layout === "horizontal") {
    return (
      <svg className="nx-nav-layout-icon" viewBox="0 0 20 14" aria-hidden>
        <rect x="1" y="1" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <rect x="3" y="3" width="14" height="2.5" rx="0.5" fill="currentColor" opacity="0.85" />
        <rect x="3" y="7.5" width="10" height="1.5" rx="0.4" fill="currentColor" opacity="0.35" />
        <rect x="3" y="10" width="8" height="1.5" rx="0.4" fill="currentColor" opacity="0.35" />
      </svg>
    );
  }
  return (
    <svg className="nx-nav-layout-icon" viewBox="0 0 20 14" aria-hidden>
      <rect x="1" y="1" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="3" y="3" width="3.5" height="8" rx="0.5" fill="currentColor" opacity="0.85" />
      <rect x="8" y="3" width="9" height="1.5" rx="0.4" fill="currentColor" opacity="0.35" />
      <rect x="8" y="6" width="7" height="1.5" rx="0.4" fill="currentColor" opacity="0.35" />
      <rect x="8" y="9" width="8" height="1.5" rx="0.4" fill="currentColor" opacity="0.35" />
    </svg>
  );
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

function PrefMenu({
  label,
  trigger,
  open,
  setOpen,
  listId,
  children,
  rootRef,
  onClose,
  wide = false,
  testId,
}: {
  label: string;
  trigger: ReactNode;
  open: boolean;
  setOpen: (v: boolean) => void;
  listId: string;
  children: ReactNode;
  rootRef: React.RefObject<HTMLDivElement | null>;
  onClose?: () => void;
  wide?: boolean;
  testId?: string;
}) {
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        onClose?.();
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        onClose?.();
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen, rootRef, onClose]);

  return (
    <div
      className={
        wide
          ? "nx-prefs__group nx-pref-menu nx-pref-menu--wide"
          : "nx-prefs__group nx-pref-menu"
      }
      ref={rootRef}
      data-testid={testId}
    >
      <span className="nx-prefs__label" id={`${listId}-label`}>
        {label}
      </span>
      <button
        type="button"
        className="nx-pref-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${listId}-label`}
        data-testid={testId ? `${testId}-trigger` : undefined}
        onClick={() => {
          setOpen(!open);
          if (open) onClose?.();
        }}
      >
        {trigger}
      </button>
      {open ? (
        <ul
          id={listId}
          className="nx-pref-menu__list"
          role="listbox"
          aria-labelledby={`${listId}-label`}
          data-testid={testId ? `${testId}-list` : undefined}
        >
          {children}
        </ul>
      ) : null}
    </div>
  );
}

function ThemePicker({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { theme, setTheme, t } = usePrefs();
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Bug: the hover-preview handlers below (onMouseLeave/onBlur/onClose) revert to "whatever
  // `theme` was in the render that created the closure." Clicking an option unmounts this list
  // (setOpen(false)), which can synchronously fire blur on the just-clicked, now-removed button
  // in the SAME commit — before this component has re-rendered with the newly selected theme.
  // That stale closure then calls applyTheme(oldTheme), silently reverting the DOM's
  // data-theme right back to the previous value even though setTheme() already persisted the
  // new one — "mixed" (or any non-default pick) visually never sticks. A ref always reflects
  // the latest selection, sidestepping the stale-closure timing entirely.
  const currentThemeRef = useRef(theme);
  useEffect(() => {
    currentThemeRef.current = theme;
  }, [theme]);

  return (
    <PrefMenu
      label={t.themeLabel}
      open={open}
      setOpen={setOpen}
      listId={listId}
      rootRef={rootRef}
      wide
      testId="pref-theme"
      onClose={() => applyTheme(currentThemeRef.current)}
      trigger={
        <>
          <ThemeSwatch mode={theme} />
          <span>{themeLabel(theme, t)}</span>
        </>
      }
    >
      {THEMES.map((mode) => (
        <li key={mode} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={theme === mode}
            className="nx-pref-option"
            data-active={theme === mode}
            data-theme={mode}
            onMouseEnter={() => applyTheme(mode)}
            onFocus={() => applyTheme(mode)}
            onMouseLeave={() => applyTheme(currentThemeRef.current)}
            onBlur={() => applyTheme(currentThemeRef.current)}
            onClick={() => {
              currentThemeRef.current = mode;
              setTheme(mode);
              setOpen(false);
            }}
          >
            <ThemeSwatch mode={mode} />
            <span className="nx-pref-option__copy">
              <span className="nx-pref-option__name">{themeLabel(mode, t)}</span>
              <span className="nx-pref-option__hint">{t.themePreviewHint}</span>
            </span>
          </button>
        </li>
      ))}
    </PrefMenu>
  );
}

function LocalePicker({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { locale, setLocale, t } = usePrefs();
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  return (
    <PrefMenu
      label={t.localeLabel}
      open={open}
      setOpen={setOpen}
      listId={listId}
      rootRef={rootRef}
      testId="pref-locale"
      trigger={
        <>
          <FlagIcon kind={locale} />
          <span>{localeLabels[locale]}</span>
        </>
      }
    >
      {LOCALES.map((code) => (
        <li key={code} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={locale === code}
            className="nx-pref-option"
            data-active={locale === code}
            onClick={() => {
              setLocale(code);
              setOpen(false);
            }}
          >
            <FlagIcon kind={code} />
            <span className="nx-pref-option__name">{localeLabels[code]}</span>
          </button>
        </li>
      ))}
    </PrefMenu>
  );
}

function NavLayoutPicker({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { navLayout, setNavLayout, t } = usePrefs();
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  return (
    <PrefMenu
      label={t.navLayoutLabel}
      open={open}
      setOpen={setOpen}
      listId={listId}
      rootRef={rootRef}
      testId="pref-nav-layout"
      trigger={
        <>
          <NavLayoutIcon layout={navLayout} />
          <span>{navLayoutLabel(navLayout, t)}</span>
        </>
      }
    >
      {NAV_LAYOUTS.map((layout) => (
        <li key={layout} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={navLayout === layout}
            className="nx-pref-option"
            data-active={navLayout === layout}
            onClick={() => {
              setNavLayout(layout);
              setOpen(false);
            }}
          >
            <NavLayoutIcon layout={layout} />
            <span className="nx-pref-option__name">{navLayoutLabel(layout, t)}</span>
          </button>
        </li>
      ))}
    </PrefMenu>
  );
}

function CurrencyPicker({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { currency, setCurrency, t } = usePrefs();
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  return (
    <PrefMenu
      label={t.currencyLabel}
      open={open}
      setOpen={setOpen}
      listId={listId}
      rootRef={rootRef}
      testId="pref-currency"
      trigger={
        <>
          <FlagIcon kind={currency} />
          <span>{CURRENCY_SYMBOLS[currency]}</span>
        </>
      }
    >
      {CURRENCIES.map((code) => (
        <li key={code} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={currency === code}
            className="nx-pref-option"
            data-active={currency === code}
            onClick={() => {
              setCurrency(code);
              setOpen(false);
            }}
          >
            <FlagIcon kind={code} />
            <span className="nx-pref-option__name">{CURRENCY_SYMBOLS[code]}</span>
          </button>
        </li>
      ))}
    </PrefMenu>
  );
}

export function PrefsControls({ compact = false }: { compact?: boolean }) {
  const [openMenu, setOpenMenu] = useState<PrefKey>(null);
  const { currencyConversionHint } = usePrefs();

  const bind = (key: Exclude<PrefKey, null>) => ({
    open: openMenu === key,
    setOpen: (v: boolean) => setOpenMenu(v ? key : null),
  });

  return (
    <div className={compact ? "nx-prefs-wrap nx-prefs-wrap--compact" : "nx-prefs-wrap"}>
      <div className={compact ? "nx-prefs nx-prefs--compact" : "nx-prefs"}>
        <LocalePicker {...bind("locale")} />
        <NavLayoutPicker {...bind("navLayout")} />
        <ThemePicker {...bind("theme")} />
        <CurrencyPicker {...bind("currency")} />
      </div>
      {currencyConversionHint ? (
        <p
          className="nx-currency-hint"
          data-testid="currency-conversion-hint"
          role="status"
        >
          {currencyConversionHint}
        </p>
      ) : null}
    </div>
  );
}
