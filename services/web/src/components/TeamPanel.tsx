"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  fetchMemberships,
  fetchOpsTeams,
  fetchPermissionProfiles,
  includeMembership,
  revokeMembership,
  updateMembership,
  type MembershipRow,
  type NamedOrgGroup,
  type PermissionProfileRow,
} from "@/lib/api";

const ROLES = ["owner", "admin", "member", "agent"] as const;
const CHAT_TAGS = [
  "support",
  "billing",
  "ops",
  "vip",
  "engineering",
] as const;

function roleLabel(
  role: string,
  t: {
    roleOwner: string;
    roleAdmin: string;
    roleMember: string;
    roleAgent: string;
  },
): string {
  switch (role) {
    case "owner":
      return t.roleOwner;
    case "admin":
      return t.roleAdmin;
    case "member":
      return t.roleMember;
    case "agent":
      return t.roleAgent;
    default:
      return role;
  }
}

function statusLabel(
  status: string,
  t: {
    membershipActive: string;
    membershipInvited: string;
    membershipSuspended: string;
    membershipRevoked: string;
  },
): string {
  switch (status) {
    case "active":
      return t.membershipActive;
    case "invited":
      return t.membershipInvited;
    case "suspended":
      return t.membershipSuspended;
    case "revoked":
      return t.membershipRevoked;
    default:
      return status;
  }
}

export function TeamPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<MembershipRow[]>([]);
  const [teams, setTeams] = useState<NamedOrgGroup[]>([]);
  const [profiles, setProfiles] = useState<PermissionProfileRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [role, setRole] = useState<string>("member");
  const [teamId, setTeamId] = useState("");
  const [profileId, setProfileId] = useState("");
  const [pending, setPending] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const manage = canManageTenant();

  const reload = useCallback(async () => {
    if (!manage) {
      setError(t.teamForbidden);
      setRows([]);
      return;
    }
    try {
      const [list, opsTeams, perms] = await Promise.all([
        fetchMemberships(),
        fetchOpsTeams().catch(() => [] as NamedOrgGroup[]),
        fetchPermissionProfiles().catch(() => [] as PermissionProfileRow[]),
      ]);
      setRows(list);
      setTeams(opsTeams);
      setProfiles(perms);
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

  function closeModal() {
    setModalOpen(false);
    setEmail("");
    setFullName("");
    setCpf("");
    setJobTitle("");
    setPassword("");
    setPasswordConfirm("");
    setRole("member");
    setTeamId("");
    setProfileId("");
  }

  async function onInclude(e: FormEvent) {
    e.preventDefault();
    if (password !== passwordConfirm) {
      setError(t.teamPasswordMismatch);
      return;
    }
    setPending(true);
    try {
      await includeMembership({
        email: email.trim(),
        role,
        name: fullName.trim() || undefined,
        cpf: cpf.trim() || undefined,
        job_title: jobTitle.trim() || undefined,
        password: password || undefined,
        password_confirmation: passwordConfirm || undefined,
        team_id: teamId || null,
        permission_profile_id: profileId || null,
      });
      closeModal();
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
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              data-testid="team-invite-open"
              onClick={() => setModalOpen(true)}
            >
              {t.teamInvite}
            </button>
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <div className="nx-table-wrap">
          <table className="nx-table" data-testid="team-table">
            <thead>
              <tr>
                <th>{t.teamEmail}</th>
                <th>{t.userLabel}</th>
                <th>{t.teamJobTitle}</th>
                <th>{t.teamRole}</th>
                <th>{t.teamSelectProfile}</th>
                <th>{t.teamTags}</th>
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
                      <input
                        key={`job-${row.id}-${row.job_title ?? ""}`}
                        className="nx-input-plain"
                        defaultValue={row.job_title ?? ""}
                        minLength={2}
                        aria-label={`${t.teamJobTitle} ${row.email ?? row.id}`}
                        data-testid={`team-job-${row.id}`}
                        onBlur={(e) => {
                          const next = e.target.value.trim();
                          const prev = (row.job_title ?? "").trim();
                          if (next === prev) {
                            return;
                          }
                          void updateMembership(row.id, {
                            job_title: next || null,
                          }).then(
                            reload,
                            (err: unknown) =>
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : t.teamLoadFail,
                              ),
                          );
                        }}
                      />
                    ) : (
                      row.job_title ?? "—"
                    )}
                  </td>
                  <td>
                    {manage ? (
                      <select
                        className="nx-select"
                        value={row.role}
                        aria-label={`${t.teamRole} ${row.email ?? row.id}`}
                        onChange={(e) => {
                          void updateMembership(row.id, {
                            role: e.target.value,
                          }).then(
                            reload,
                            (err: unknown) =>
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : t.teamLoadFail,
                              ),
                          );
                        }}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {roleLabel(r, t)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      roleLabel(row.role, t)
                    )}
                  </td>
                  <td>
                    {manage ? (
                      <select
                        className="nx-select"
                        value={row.permission_profile_id ?? ""}
                        aria-label={`${t.teamSelectProfile} ${row.email ?? row.id}`}
                        data-testid={`team-profile-${row.id}`}
                        onChange={(e) => {
                          void updateMembership(row.id, {
                            permission_profile_id: e.target.value || null,
                          }).then(
                            reload,
                            (err: unknown) =>
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : t.teamLoadFail,
                              ),
                          );
                        }}
                      >
                        <option value="">—</option>
                        {profiles.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      row.permission_profile_name ?? "—"
                    )}
                  </td>
                  <td>
                    {manage ? (
                      <div
                        className="nx-tag-chips"
                        data-testid={`team-tags-${row.id}`}
                      >
                        {CHAT_TAGS.map((tag) => {
                          const on = (row.tags ?? []).includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              className="nx-tag-chip"
                              data-on={on ? "1" : "0"}
                              aria-pressed={on}
                              onClick={() => {
                                const cur = new Set(row.tags ?? []);
                                if (on) cur.delete(tag);
                                else cur.add(tag);
                                void updateMembership(row.id, {
                                  tags: Array.from(cur),
                                }).then(
                                  reload,
                                  (err: unknown) =>
                                    setError(
                                      err instanceof ApiError
                                        ? err.message
                                        : t.teamLoadFail,
                                    ),
                                );
                              }}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      (row.tags ?? []).join(", ") || "—"
                    )}
                  </td>
                  <td>{statusLabel(row.status, t)}</td>
                  <td>
                    {manage ? (
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        onClick={() => {
                          void revokeMembership(row.id).then(
                            reload,
                            (err: unknown) =>
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : t.teamLoadFail,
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

      <NxModal
        open={modalOpen}
        title={t.teamInvite}
        onClose={closeModal}
        size="md"
        testId="team-invite-modal"
      >
        <form className="nx-modal-form nx-modal-form--dense" onSubmit={onInclude}>
          <p className="nx-lede nx-lede--soft">{t.teamNewUserHint}</p>
          <div className="nx-modal-grid">
            <label className="nx-modal-grid__full">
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
            <label className="nx-modal-grid__full">
              <span>{t.teamFullName}</span>
              <input
                className="nx-input-plain"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                data-testid="team-invite-name"
              />
            </label>
            <label>
              <span>{t.teamCpf}</span>
              <input
                className="nx-input-plain"
                required
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                data-testid="team-invite-cpf"
                placeholder="000.000.000-00"
              />
            </label>
            <label>
              <span>{t.teamJobTitle}</span>
              <input
                className="nx-input-plain"
                required
                minLength={2}
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                data-testid="team-invite-job"
              />
            </label>
            <label className="nx-modal-grid__full">
              <span>{t.teamRole}</span>
              <select
                className="nx-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                data-testid="team-invite-role"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r, t)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.teamSelectTeam}</span>
              <select
                className="nx-select"
                required
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                data-testid="team-invite-team"
              >
                <option value="" disabled>
                  —
                </option>
                {teams.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.teamSelectProfile}</span>
              <select
                className="nx-select"
                required
                value={profileId}
                onChange={(e) => setProfileId(e.target.value)}
                data-testid="team-invite-profile"
              >
                <option value="" disabled>
                  —
                </option>
                {profiles.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.teamPassword}</span>
              <input
                className="nx-input-plain"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="team-invite-password"
              />
            </label>
            <label>
              <span>{t.teamPasswordConfirm}</span>
              <input
                className="nx-input-plain"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                data-testid="team-invite-password-confirm"
              />
            </label>
          </div>
          <div className="nx-modal__footer">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={closeModal}
            >
              {t.accountsCancel}
            </button>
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
      </NxModal>
    </section>
  );
}
