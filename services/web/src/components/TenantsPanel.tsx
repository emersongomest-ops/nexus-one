"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  archiveTenantAdmin,
  createTenantAdmin,
  fetchTenantsAdmin,
  updateTenantAdmin,
  type TenantAdminRow,
} from "@/lib/api";

/** ENV-01 — platform.super environment admin. */
export function TenantsPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<TenantAdminRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [planCode, setPlanCode] = useState("");
  const [seatQuota, setSeatQuota] = useState("");

  const load = useCallback(async () => {
    setPending(true);
    try {
      setRows(await fetchTenantsAdmin());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.tenantsLoadFail);
    } finally {
      setPending(false);
    }
  }, [t.tenantsLoadFail]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      await createTenantAdmin({
        name: name.trim(),
        slug: slug.trim(),
        planCode: planCode.trim() || null,
        seatQuota: seatQuota ? Number(seatQuota) : null,
      });
      setName("");
      setSlug("");
      setPlanCode("");
      setSeatQuota("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.tenantsSaveFail);
      setPending(false);
    }
  }

  async function onArchive(id: string) {
    setPending(true);
    try {
      await archiveTenantAdmin(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.tenantsSaveFail);
      setPending(false);
    }
  }

  async function onToggleStatus(row: TenantAdminRow) {
    const next = row.status === "active" ? "suspended" : "active";
    setPending(true);
    try {
      await updateTenantAdmin(row.id, { status: next });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.tenantsSaveFail);
      setPending(false);
    }
  }

  return (
    <section data-testid="tenants-panel" className="nx-tenants">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navTenants}</p>
          <h1>{t.tenantsTitle}</h1>
          <p className="nx-lede">{t.tenantsLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
            {t.tenantsScopeNote}
          </p>
        </div>
      </div>

      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      <form className="nx-form nx-tenants__form" onSubmit={onCreate} data-testid="tenants-create-form">
        <div className="nx-field">
          <label htmlFor="tenant-name">{t.tenantsName}</label>
          <input
            id="tenant-name"
            className="nx-input-plain"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="tenants-name"
          />
        </div>
        <div className="nx-field">
          <label htmlFor="tenant-slug">{t.tenantsSlug}</label>
          <input
            id="tenant-slug"
            className="nx-input-plain"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            data-testid="tenants-slug"
          />
        </div>
        <div className="nx-field">
          <label htmlFor="tenant-plan">{t.tenantsPlan}</label>
          <input
            id="tenant-plan"
            className="nx-input-plain"
            value={planCode}
            onChange={(e) => setPlanCode(e.target.value)}
            data-testid="tenants-plan"
          />
        </div>
        <div className="nx-field">
          <label htmlFor="tenant-seats">{t.tenantsSeats}</label>
          <input
            id="tenant-seats"
            className="nx-input-plain"
            type="number"
            min={1}
            value={seatQuota}
            onChange={(e) => setSeatQuota(e.target.value)}
            data-testid="tenants-seats"
          />
        </div>
        <button className="nx-btn nx-btn-primary" type="submit" disabled={pending} data-testid="tenants-create">
          {t.tenantsCreate}
        </button>
      </form>

      <div className="nx-table-wrap">
        <table className="nx-table" data-testid="tenants-table">
          <thead>
            <tr>
              <th scope="col">{t.tenantsName}</th>
              <th scope="col">{t.tenantsSlug}</th>
              <th scope="col">{t.tenantsStatus}</th>
              <th scope="col">{t.tenantsPlan}</th>
              <th scope="col">{t.tenantsSeats}</th>
              <th scope="col">{t.tenantsActions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} data-testid={`tenant-row-${row.slug}`}>
                <td>{row.name}</td>
                <td>
                  <code>{row.slug}</code>
                </td>
                <td>{row.status}</td>
                <td>{row.plan_code ?? "—"}</td>
                <td>{row.seat_quota ?? "—"}</td>
                <td className="nx-btn-row">
                  {row.status !== "archived" ? (
                    <>
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        disabled={pending}
                        onClick={() => void onToggleStatus(row)}
                      >
                        {row.status === "active" ? t.tenantsSuspend : t.tenantsActivate}
                      </button>
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        disabled={pending}
                        data-testid={`tenants-archive-${row.slug}`}
                        onClick={() => void onArchive(row.id)}
                      >
                        {t.tenantsArchive}
                      </button>
                    </>
                  ) : (
                    <span className="nx-muted">{t.tenantsArchived}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pending && rows.length === 0 ? <p className="nx-lede">{t.loadingContext}</p> : null}
    </section>
  );
}
