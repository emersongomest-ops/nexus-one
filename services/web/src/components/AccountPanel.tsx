"use client";

import { FormEvent, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  changePassword,
  fetchMe,
  updateMe,
} from "@/lib/api";

export function AccountPanel({
  onOpenDiagnostics,
}: {
  onOpenDiagnostics?: () => void;
}) {
  const { t } = usePrefs();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordPending, setPasswordPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchMe();
        if (cancelled) return;
        setName(me.name);
        setEmail(me.email);
        setRole(me.role);
        setTenantId(me.tenant_id);
        setUserId(me.user_id);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setNotice(null);
    try {
      const me = await updateMe(name.trim());
      setName(me.name);
      setNotice(t.accountSaved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
    } finally {
      setPending(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordPending(true);
    setNotice(null);
    setError(null);
    try {
      await changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice(t.accountPasswordSaved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.accountPasswordFail);
    } finally {
      setPasswordPending(false);
    }
  }

  return (
    <section data-testid="account-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAccount}</p>
          <h1>{t.accountTitle}</h1>
          <p className="nx-lede">{t.accountLede}</p>
          <p className="nx-lede nx-lede--soft">{t.accountScopeNote}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="nx-notice" role="status">
          {notice}
        </p>
      ) : null}
      <form className="nx-account-form" onSubmit={onSave}>
        <label className="nx-field">
          <span>{t.userLabel}</span>
          <input
            className="nx-input-plain"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            data-testid="account-name"
          />
        </label>
        <label className="nx-field">
          <span>{t.emailLabel}</span>
          <input className="nx-input-plain" value={email} disabled readOnly />
          <span className="nx-field-hint">{t.accountEmailHint}</span>
        </label>
        <p className="nx-lede">
          {t.teamRole}: {role ?? "—"}
        </p>
        <p className="nx-lede nx-lede--soft">{t.accountTeamHint}</p>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="account-save"
        >
          {pending ? t.accountSaving : t.accountSave}
        </button>
      </form>

      <form
        className="nx-account-form nx-account-form--password"
        onSubmit={onChangePassword}
        data-testid="account-password-form"
      >
        <h2 className="nx-account-form__title">{t.accountPasswordTitle}</h2>
        <label className="nx-field">
          <span>{t.accountPasswordCurrent}</span>
          <input
            className="nx-input-plain"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            data-testid="account-password-current"
          />
        </label>
        <label className="nx-field">
          <span>{t.accountPasswordNew}</span>
          <input
            className="nx-input-plain"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            data-testid="account-password-new"
          />
        </label>
        <label className="nx-field">
          <span>{t.accountPasswordConfirm}</span>
          <input
            className="nx-input-plain"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            data-testid="account-password-confirm"
          />
        </label>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={passwordPending}
          data-testid="account-password-save"
        >
          {passwordPending ? t.accountPasswordSaving : t.accountPasswordSave}
        </button>
      </form>

      {canManageTenant(role) && onOpenDiagnostics ? (
        <p style={{ marginTop: "1.25rem" }}>
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            onClick={onOpenDiagnostics}
            data-testid="account-open-diagnostics"
          >
            {t.navDiagnostics}
          </button>
        </p>
      ) : null}
      <details
        className="nx-account-advanced"
        open={advancedOpen}
        onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary>{t.accountAdvanced}</summary>
        <dl className="nx-metrics">
          <div className="nx-metric">
            <dt>{t.tenantLabel}</dt>
            <dd>{tenantId || "—"}</dd>
            <span />
          </div>
          <div className="nx-metric">
            <dt>{t.userLabel}</dt>
            <dd>{userId ?? "—"}</dd>
            <span />
          </div>
        </dl>
      </details>
    </section>
  );
}
