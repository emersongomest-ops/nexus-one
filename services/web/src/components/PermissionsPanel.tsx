"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  createPermissionProfile,
  deletePermissionProfile,
  fetchChatDirectory,
  fetchMe,
  fetchPermissionCapabilities,
  fetchPermissionProfiles,
  updatePermissionProfile,
  type PermissionProfileRow,
} from "@/lib/api";
import { capabilityLabel } from "@/lib/capabilityLabels";

type TenantOption = { id: string; name: string };

export function PermissionsPanel() {
  const { t } = usePrefs();
  const [platformSuper, setPlatformSuper] = useState(false);
  const [profiles, setProfiles] = useState<PermissionProfileRow[]>([]);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [tenantOptions, setTenantOptions] = useState<TenantOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<"tenant" | "platform">("tenant");
  const [pickedCaps, setPickedCaps] = useState<string[]>([]);
  const [grantsPlatformSuper, setGrantsPlatformSuper] = useState(false);
  const [visibleToClient, setVisibleToClient] = useState(false);
  const [pickedTenants, setPickedTenants] = useState<string[]>([]);

  const reload = useCallback(async () => {
    try {
      const [me, list, caps] = await Promise.all([
        fetchMe(),
        fetchPermissionProfiles(),
        fetchPermissionCapabilities(),
      ]);
      setPlatformSuper(me.platform_super);
      setProfiles(list);
      setCapabilities(caps);
      if (me.platform_super) {
        const dir = await fetchChatDirectory("platform").catch(() => []);
        const seen = new Map<string, string>();
        for (const p of dir) {
          if (p.tenant_id && !seen.has(p.tenant_id)) {
            seen.set(p.tenant_id, p.tenant_name || p.tenant_id);
          }
        }
        setTenantOptions(
          Array.from(seen.entries()).map(([id, tname]) => ({ id, name: tname })),
        );
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.permissionsLoadFail);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  function toggleCap(cap: string) {
    setPickedCaps((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap],
    );
  }

  function toggleTenant(id: string) {
    setPickedTenants((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await createPermissionProfile({
        name: name.trim(),
        description: description.trim() || undefined,
        scope,
        capabilities: pickedCaps,
        grantsPlatformSuper: platformSuper ? grantsPlatformSuper : false,
        visibleToClient,
        tenantIds: scope === "platform" ? pickedTenants : [],
      });
      setNotice(t.permissionsCreateOk);
      setName("");
      setDescription("");
      setScope("tenant");
      setPickedCaps([]);
      setGrantsPlatformSuper(false);
      setVisibleToClient(false);
      setPickedTenants([]);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.permissionsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onToggleVisible(profile: PermissionProfileRow) {
    try {
      await updatePermissionProfile(profile.id, { visibleToClient: !profile.visible_to_client });
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.permissionsUpdateFail);
    }
  }

  async function onDelete(profile: PermissionProfileRow) {
    if (!window.confirm(t.permissionsDeleteConfirm)) return;
    try {
      await deletePermissionProfile(profile.id);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.permissionsDeleteFail);
    }
  }

  return (
    <section data-testid="permissions-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navPermissions}</p>
          <h1>{t.permissionsTitle}</h1>
          <p className="nx-lede">{t.permissionsLede}</p>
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

      <form
        className="nx-account-form nx-permissions-form"
        onSubmit={onCreate}
        data-testid="permissions-create-form"
      >
        <h2 className="nx-account-form__title">{t.permissionsNewProfile}</h2>
        <div className="nx-permissions-form__grid">
          <label className="nx-field">
            <span>{t.permissionsFieldName}</span>
            <input
              className="nx-input-plain"
              value={name}
              required
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              data-testid="permissions-name"
            />
          </label>
          <label className="nx-field">
            <span>{t.permissionsFieldDescription}</span>
            <input
              className="nx-input-plain"
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="permissions-description"
            />
          </label>
        </div>

        {platformSuper ? (
          <label className="nx-field">
            <span>{t.permissionsFieldScope}</span>
            <select
              className="nx-select"
              value={scope}
              onChange={(e) => setScope(e.target.value as "tenant" | "platform")}
              data-testid="permissions-scope"
            >
              <option value="tenant">{t.permissionsScopeTenant}</option>
              <option value="platform">{t.permissionsScopePlatform}</option>
            </select>
          </label>
        ) : null}

        <fieldset className="nx-field nx-permissions-caps">
          <legend>{t.permissionsFieldCapabilities}</legend>
          <div className="nx-permissions-caps__grid">
            {capabilities.map((cap) => (
              <label key={cap} className="nx-permissions-caps__item">
                <input
                  type="checkbox"
                  checked={pickedCaps.includes(cap)}
                  onChange={() => toggleCap(cap)}
                />
                <span>{capabilityLabel(cap, t)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="nx-field nx-field--check">
          <input
            type="checkbox"
            checked={visibleToClient}
            onChange={(e) => setVisibleToClient(e.target.checked)}
            data-testid="permissions-visible-to-client"
          />
          <span>{t.permissionsFieldVisibleToClient}</span>
        </label>

        {platformSuper && scope === "platform" ? (
          <>
            <label className="nx-field nx-field--check">
              <input
                type="checkbox"
                checked={grantsPlatformSuper}
                onChange={(e) => setGrantsPlatformSuper(e.target.checked)}
                data-testid="permissions-grants-super"
              />
              <span>{t.permissionsFieldGrantsSuper}</span>
            </label>

            <fieldset className="nx-field nx-permissions-caps">
              <legend>{t.permissionsFieldTenants}</legend>
              <div className="nx-permissions-caps__grid">
                {tenantOptions.map((opt) => (
                  <label key={opt.id} className="nx-permissions-caps__item">
                    <input
                      type="checkbox"
                      checked={pickedTenants.includes(opt.id)}
                      onChange={() => toggleTenant(opt.id)}
                    />
                    <span>{opt.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        ) : null}

        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending || pickedCaps.length === 0}
          data-testid="permissions-create-submit"
        >
          {pending ? t.permissionsCreatePending : t.permissionsCreate}
        </button>
      </form>

      <h2 className="nx-account-form__title">{t.permissionsListTitle}</h2>
      <ul className="nx-list" data-testid="permissions-list">
        {profiles.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.permissionsListEmpty}</li>
        ) : (
          profiles.map((p) => (
            <li key={p.id} className="nx-list__item" data-testid="permissions-row">
              <strong>{p.name}</strong>
              <span className="nx-status-pill">
                {p.scope === "platform" ? t.permissionsScopePlatform : t.permissionsScopeTenant}
              </span>
              {p.grants_platform_super ? (
                <span className="nx-status-pill" data-status="sla_breached">
                  {t.permissionsFieldGrantsSuper}
                </span>
              ) : null}
              <p className="nx-lede nx-lede--soft">{p.description}</p>
              <p className="nx-lede nx-lede--soft">
                {p.capabilities.map((cap) => capabilityLabel(cap, t)).join(", ")}
              </p>
              <p className="nx-lede nx-lede--soft">
                {t.permissionsFieldTenants}: {p.tenant_names.join(", ") || "—"}
              </p>
              <div>
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost"
                  onClick={() => void onToggleVisible(p)}
                  data-testid="permissions-toggle-visible"
                >
                  {p.visible_to_client
                    ? t.permissionsHideFromClient
                    : t.permissionsFieldVisibleToClient}
                </button>{" "}
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost"
                  onClick={() => void onDelete(p)}
                  data-testid="permissions-delete"
                >
                  {t.permissionsDelete}
                </button>
              </div>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
