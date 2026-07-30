"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  fetchMemberships,
  inviteMembership,
  revokeMembership,
  updateMembership,
  type MembershipRow,
} from "@/lib/api";

const ROLES = ["owner", "admin", "member", "agent"] as const;

export function TeamPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<MembershipRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("member");
  const [pending, setPending] = useState(false);
  const manage = canManageTenant();

  const reload = useCallback(async () => {
    if (!manage) {
      setError(t.teamForbidden);
      setRows([]);
      return;
    }
    try {
      const list = await fetchMemberships();
      setRows(list);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 401)) {
        setError(t.teamForbidden);
      } else {
        setError(err instanceof ApiError ? err.message : t.teamLoadFail);
      }
    }
  }, [manage, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      await inviteMembership({ email: email.trim(), role });
      setEmail("");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.teamLoadFail);
    } finally {
      setPending(false);
    }
  }

  return (
    <section data-testid="team-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navTeam}</p>
          <h1>{t.teamTitle}</h1>
          <p className="nx-lede">{t.teamLede}</p>
        </div>
        {manage ? (
          <div className="nx-dash-actions">
            <p className="nx-panel-meta">
              {t.resultsCount.replace("{n}", String(rows.length))}
            </p>
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {manage ? (
        <details className="nx-ticket-compose" data-testid="team-invite-compose">
          <summary>{t.teamInvite}</summary>
          <form
            className="nx-ticket-compose__body nx-team-invite"
            onSubmit={onInvite}
          >
            <label>
              <span>{t.teamEmail}</span>
              <input
                className="nx-input-plain"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="team-invite-email"
              />
            </label>
            <label>
              <span>{t.teamRole}</span>
              <select
                className="nx-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                data-testid="team-invite-role"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <div className="nx-ticket-compose__actions">
              <button
                type="submit"
                className="nx-btn nx-btn-primary"
                disabled={pending}
                data-testid="team-invite-submit"
              >
                {pending ? t.teamInviting : t.teamInvite}
              </button>
            </div>
          </form>
        </details>
      ) : null}
      {rows.length > 0 ? (
        <div className="nx-table-wrap">
          <table className="nx-table" data-testid="team-table">
            <thead>
              <tr>
                <th>{t.teamEmail}</th>
                <th>{t.userLabel}</th>
                <th>{t.teamRole}</th>
                <th>{t.teamStatus}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.email ?? "—"}</td>
                  <td>{row.name ?? "—"}</td>
                  <td>
                    {manage ? (
                      <select
                        className="nx-select"
                        value={row.role}
                        aria-label={`${t.teamRole} ${row.email ?? row.id}`}
                        onChange={(e) => {
                          void updateMembership(row.id, { role: e.target.value }).then(
                            reload,
                            (err: unknown) =>
                              setError(
                                err instanceof ApiError ? err.message : t.teamLoadFail,
                              ),
                          );
                        }}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      row.role
                    )}
                  </td>
                  <td>{row.status}</td>
                  <td>
                    {manage ? (
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        onClick={() => {
                          void revokeMembership(row.id).then(reload, (err: unknown) =>
                            setError(
                              err instanceof ApiError ? err.message : t.teamLoadFail,
                            ),
                          );
                        }}
                      >
                        {t.teamRemove}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
