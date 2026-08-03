"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";

function initials(name: string, email: string): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}

export function UserMenu({
  name,
  email,
  avatarUrl,
  onAccount,
  onDiagnostics,
  onLeave,
  leavePending,
}: {
  name: string;
  email: string;
  avatarUrl?: string | null;
  onAccount: () => void;
  /** RN request: diagnostics lives in the account dropdown, not as its own nav tab. */
  onDiagnostics?: () => void;
  onLeave: () => void;
  leavePending?: boolean;
}) {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const label = initials(name, email);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="nx-user-menu" ref={wrapRef} data-testid="user-menu">
      <button
        type="button"
        className="nx-user-menu__avatar"
        data-testid="user-menu-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={t.userMenuLabel}
        title={name || email}
        onClick={() => setOpen((v) => !v)}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" aria-hidden />
        ) : (
          <span aria-hidden>{label}</span>
        )}
      </button>
      <div
        id={menuId}
        className="nx-user-menu__panel"
        role="menu"
        hidden={!open}
        data-testid="user-menu-panel"
      >
        <div className="nx-user-menu__meta">
          <strong>{name || "—"}</strong>
          <span>{email || "—"}</span>
        </div>
        <button
          type="button"
          role="menuitem"
          className="nx-user-menu__item"
          data-testid="user-menu-account"
          onClick={() => {
            setOpen(false);
            onAccount();
          }}
        >
          {t.userMenuProfile}
        </button>
        {onDiagnostics ? (
          <button
            type="button"
            role="menuitem"
            className="nx-user-menu__item"
            data-testid="user-menu-diagnostics"
            onClick={() => {
              setOpen(false);
              onDiagnostics();
            }}
          >
            {t.navDiagnostics}
          </button>
        ) : null}
        <button
          type="button"
          role="menuitem"
          className="nx-user-menu__item"
          data-testid="user-menu-leave"
          disabled={leavePending}
          onClick={() => {
            setOpen(false);
            onLeave();
          }}
        >
          {t.leave}
        </button>
      </div>
    </div>
  );
}
