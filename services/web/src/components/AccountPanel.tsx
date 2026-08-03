"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ActivityEvent,
  ApiError,
  changePassword,
  deleteAvatar,
  eraseMyAccount,
  exportMyData,
  fetchMe,
  fetchMyActivity,
  logout,
  updateMe,
  uploadAvatar,
} from "@/lib/api";
import { clearSession } from "@/lib/session";

function initials(name: string, email: string): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}

/** Mirrors App\Support\Validation\Cpf::isValid — real checksum, not just 11 digits. */
function isValidCpf(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  for (let position = 9; position <= 10; position++) {
    let sum = 0;
    for (let i = 0; i < position; i++) {
      sum += Number(digits[i]) * (position + 1 - i);
    }
    let remainder = (sum * 10) % 11;
    if (remainder === 10) remainder = 0;
    if (remainder !== Number(digits[position])) return false;
  }
  return true;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function AccountPanel() {
  const { t } = usePrefs();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPending, setAvatarPending] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [role, setRole] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordPending, setPasswordPending] = useState(false);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [activityOffset, setActivityOffset] = useState(0);
  const [activityHasMore, setActivityHasMore] = useState(false);
  const [activityPending, setActivityPending] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const ACTIVITY_PAGE = 20;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchMe();
        if (cancelled) return;
        setName(me.name);
        setEmail(me.email);
        setCpf(me.cpf ?? "");
        setAvatarUrl(me.avatar_url ?? null);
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

  async function loadActivity(offset: number) {
    setActivityPending(true);
    setActivityError(null);
    try {
      const res = await fetchMyActivity({ limit: ACTIVITY_PAGE, offset });
      setActivity((prev) => (offset === 0 ? res.data : [...prev, ...res.data]));
      setActivityOffset(offset + res.data.length);
      setActivityHasMore(res.meta.has_more);
    } catch (err) {
      setActivityError(err instanceof ApiError ? err.message : t.accountActivityFail);
    } finally {
      setActivityPending(false);
    }
  }

  useEffect(() => {
    void loadActivity(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function activityLabel(type: string): string {
    switch (type) {
      case "auth.login":
        return t.activityTypeAuthLogin;
      case "auth.logout":
        return t.activityTypeAuthLogout;
      case "membership.invited":
        return t.activityTypeMembershipInvited;
      case "membership.revoked":
        return t.activityTypeMembershipRevoked;
      default:
        return type;
    }
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const trimmedCpf = cpf.trim();
    if (trimmedCpf !== "" && !isValidCpf(trimmedCpf)) {
      setError(t.accountCpfInvalid);
      return;
    }
    setPending(true);
    setNotice(null);
    setError(null);
    try {
      const me = await updateMe(name.trim(), { cpf: trimmedCpf === "" ? null : trimmedCpf });
      setName(me.name);
      setCpf(me.cpf ?? "");
      setNotice(t.accountSaved);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setError(t.accountCpfInvalid);
      } else {
        setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
      }
    } finally {
      setPending(false);
    }
  }

  async function onAvatarPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarPending(true);
    setAvatarError(null);
    try {
      const res = await uploadAvatar(file);
      setAvatarUrl(res.avatar_url);
      setNotice(t.accountAvatarSaved);
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : t.accountAvatarFail);
    } finally {
      setAvatarPending(false);
    }
  }

  async function onAvatarRemove() {
    setAvatarPending(true);
    setAvatarError(null);
    try {
      await deleteAvatar();
      setAvatarUrl(null);
      setNotice(t.accountAvatarSaved);
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : t.accountAvatarFail);
    } finally {
      setAvatarPending(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordPending(true);
    setNotice(null);
    setError(null);
    try {
      await changePassword({
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setNewPassword("");
      setConfirmPassword("");
      setNotice(t.accountPasswordSaved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.accountPasswordFail);
    } finally {
      setPasswordPending(false);
    }
  }

  async function onExportData() {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nexus-data-export-${userId ?? "me"}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(t.accountDsarExportOk);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.accountDsarExportFail);
    } finally {
      setPending(false);
    }
  }

  async function onEraseAccount() {
    if (!window.confirm(t.accountDsarEraseConfirm)) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await eraseMyAccount();
      // Never claim full success when a satellite didn't confirm — same honesty rule as the
      // Core response (ADR-NX-029).
      setNotice(
        result.status === "complete"
          ? t.accountDsarEraseOk
          : t.accountDsarErasePartial,
      );
      try {
        await logout();
      } catch {
        // token may already be revoked
      }
      clearSession();
      // Give the user time to actually read whether erasure was complete or partial
      // before being redirected away from the message.
      window.setTimeout(() => {
        window.location.href = "/";
      }, 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.accountDsarEraseFail);
      setPending(false);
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

      <section className="nx-account-section" data-testid="account-section-profile">
        <h2 className="nx-account-section__title">{t.accountSectionProfile}</h2>
        <div className="nx-account-form" data-testid="account-avatar">
          <h3 className="nx-account-form__title">{t.accountAvatarTitle}</h3>
          <div className="nx-account-avatar-row">
            <span className="nx-account-avatar-preview" data-testid="account-avatar-preview">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" />
              ) : (
                <span aria-hidden>{initials(name, email)}</span>
              )}
            </span>
            <div className="nx-account-avatar-actions">
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => void onAvatarPick(e)}
                  data-testid="account-avatar-input"
                />
                <button
                  type="button"
                  className="nx-btn nx-btn-primary"
                  disabled={avatarPending}
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="account-avatar-upload"
                >
                  {avatarPending ? t.accountAvatarUploading : t.accountAvatarUpload}
                </button>
                {avatarUrl ? (
                  <button
                    type="button"
                    className="nx-btn"
                    disabled={avatarPending}
                    onClick={() => void onAvatarRemove()}
                    data-testid="account-avatar-remove"
                  >
                    {t.accountAvatarRemove}
                  </button>
                ) : null}
              </div>
              <p className="nx-field-hint">{t.accountAvatarHint}</p>
              {avatarError ? (
                <p className="nx-error" role="alert">
                  {avatarError}
                </p>
              ) : null}
            </div>
          </div>
        </div>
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
          <label className="nx-field">
            <span>{t.accountCpfLabel}</span>
            <input
              className="nx-input-plain"
              value={cpf}
              onChange={(e) => setCpf(e.target.value)}
              placeholder="000.000.000-00"
              maxLength={14}
              data-testid="account-cpf"
            />
            <span className="nx-field-hint">{t.accountCpfHint}</span>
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
      </section>

      <section className="nx-account-section" data-testid="account-section-security">
        <h2 className="nx-account-section__title">{t.accountSectionSecurity}</h2>
        <form
          className="nx-account-form nx-account-form--password"
          onSubmit={onChangePassword}
          data-testid="account-password-form"
        >
          <h3 className="nx-account-form__title">{t.accountPasswordTitle}</h3>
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
      </section>

      <section className="nx-account-section" data-testid="account-section-privacy">
        <h2 className="nx-account-section__title">{t.accountSectionPrivacy}</h2>
        <div className="nx-account-form" data-testid="account-dsar">
          <h3 className="nx-account-form__title">{t.accountDsarTitle}</h3>
          <p className="nx-lede nx-lede--soft">{t.accountDsarLede}</p>
          <div className="nx-account-actions">
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              onClick={() => void onExportData()}
              data-testid="account-dsar-export"
            >
              {t.accountDsarExport}
            </button>
            <button
              type="button"
              className="nx-btn"
              disabled={pending}
              onClick={() => void onEraseAccount()}
              data-testid="account-dsar-erase"
            >
              {t.accountDsarErase}
            </button>
          </div>
        </div>
      </section>

      <section className="nx-account-section" data-testid="account-section-activity">
        <h2 className="nx-account-section__title">{t.accountSectionActivity}</h2>
        <div className="nx-account-form" data-testid="account-activity">
          <h3 className="nx-account-form__title">{t.accountActivityTitle}</h3>
          <p className="nx-lede nx-lede--soft">{t.accountActivityLede}</p>
          {activityError ? (
            <p className="nx-error" role="alert">
              {activityError}
            </p>
          ) : null}
          {activity.length === 0 && !activityPending ? (
            <p className="nx-lede nx-lede--soft">{t.accountActivityEmpty}</p>
          ) : (
            <ol className="nx-account-timeline" data-testid="account-activity-list">
              {activity.map((ev) => (
                <li key={ev.id} className="nx-account-timeline__item">
                  <span className="nx-account-timeline__dot" aria-hidden />
                  <div>
                    <p className="nx-account-timeline__label">{activityLabel(ev.type)}</p>
                    <p className="nx-account-timeline__meta">{formatDateTime(ev.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {activityHasMore ? (
            <button
              type="button"
              className="nx-btn"
              disabled={activityPending}
              onClick={() => void loadActivity(activityOffset)}
              data-testid="account-activity-load-more"
            >
              {t.accountActivityLoadMore}
            </button>
          ) : null}
        </div>
      </section>

      <details
        className="nx-account-advanced"
        open={advancedOpen}
        onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary>{t.accountAdvanced}</summary>
        <p className="nx-field-hint">{t.accountMigrationHint}</p>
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
