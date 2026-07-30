"use client";

import { Suspense, useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type Echo from "laravel-echo";
import { BrandMesh } from "@/components/BrandMesh";
import { DashboardPanel } from "@/components/DashboardPanel";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ServicesHubPanel } from "@/components/ServicesHubPanel";
import { WorkspaceFooter } from "@/components/WorkspaceFooter";
import { ApiError, fetchMe, logout, type TenantSummary } from "@/lib/api";
import { createEchoClient, tenantChannel } from "@/lib/echo";
import {
  clearSession,
  getAccessToken,
  getTenantId,
  getTenants,
  setTenantId,
} from "@/lib/session";

type Me = {
  tenant_id: string;
  user_id: number;
  email: string;
  name: string;
  service: string;
};
type Tab = "dashboard" | "services" | "session";

export default function WorkspacePage() {
  const router = useRouter();
  const { t } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [tenantId, setTenantIdState] = useState<string | null>(null);
  const [tenants, setTenantsState] = useState<TenantSummary[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState("idle");
  const [roomOk, setRoomOk] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const leave = useCallback(() => {
    const token = getAccessToken();
    clearSession();
    router.replace("/");
    if (token) {
      void logout({ token }).catch(() => undefined);
    }
  }, [router]);

  const copyValue = useCallback(async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1330);
    } catch {
      setCopied(null);
    }
  }, []);

  const switchTenant = useCallback((nextId: string) => {
    if (!nextId || nextId === getTenantId()) return;
    setTenantId(nextId);
    setTenantIdState(nextId);
    setMe(null);
    setError(null);
    setRoomStatus("idle");
    setRoomOk(false);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    const activeTenant = getTenantId();
    const knownTenants = getTenants();
    if (!token || !activeTenant) {
      router.replace("/");
      return;
    }
    setTenantIdState(activeTenant);
    setTenantsState(knownTenants);
  }, [router]);

  useEffect(() => {
    const token = getAccessToken();
    const activeTenant = tenantId ?? getTenantId();
    if (!token || !activeTenant) {
      return;
    }

    let cancelled = false;
    let echo: Echo<"reverb"> | null = null;

    (async () => {
      try {
        const profile = await fetchMe({ token, tenantId: activeTenant });
        if (cancelled) return;
        setMe(profile);

        if (!process.env.NEXT_PUBLIC_REVERB_KEY) {
          setRoomStatus(t.roomReverbMissing);
          setRoomOk(false);
          return;
        }

        echo = createEchoClient({ accessToken: token });
        setRoomStatus(t.roomConnecting);

        const channel = echo.join(tenantChannel(activeTenant));
        channel
          .here(() => {
            if (!cancelled) {
              setRoomStatus(t.roomPresent);
              setRoomOk(true);
            }
          })
          .error((err: unknown) => {
            if (!cancelled) {
              setRoomOk(false);
              const detail = err instanceof Error ? err.message : "auth/ws";
              setRoomStatus(t.roomFail.replace("{detail}", detail));
            }
          });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          if (err.status === 401 || err.status === 403) {
            clearSession();
          }
          return;
        }
        setError(t.workspaceLoadFail);
      }
    })();

    return () => {
      cancelled = true;
      echo?.disconnect();
    };
  }, [router, tenantId, reloadKey, t]);

  const activeTenant = tenants.find((row) => row.id === tenantId) ?? null;

  return (
    <div className="nx-shell nx-fade">
      <div className="nx-shell__atmosphere" aria-hidden>
        <div className="nx-shell__noise" />
        <div className="nx-shell__glow" />
        <BrandMesh className="nx-shell__mesh" />
      </div>
      <header className="nx-topbar">
        <div className="nx-topbar-left">
          <p className="nx-topbar-brand">
            <span className="nx-topbar-brand__mark" aria-hidden />
            Nexus <span>One</span>
          </p>
          <nav className="nx-nav" aria-label="Workspace">
            <button
              type="button"
              className="nx-nav__item"
              data-active={tab === "dashboard"}
              data-testid="nav-dashboard"
              onClick={() => setTab("dashboard")}
            >
              {t.navDashboard}
            </button>
            <button
              type="button"
              className="nx-nav__item"
              data-active={tab === "services"}
              data-testid="nav-services"
              onClick={() => setTab("services")}
            >
              {t.navServices}
            </button>
            <button
              type="button"
              className="nx-nav__item"
              data-active={tab === "session"}
              data-testid="nav-session"
              onClick={() => setTab("session")}
            >
              {t.navSession}
            </button>
          </nav>
        </div>
        <div className="nx-topbar-actions">
          <PrefsControls compact />
          {tenants.length > 0 ? (
            <label className="nx-tenant-switch nx-tenant-switch--bar">
              <span className="nx-tenant-switch__label">{t.tenantLabel}</span>
              <select
                className="nx-select"
                value={tenantId ?? ""}
                aria-label={t.tenantSwitchHint}
                data-testid="tenant-switch"
                onChange={(e) => switchTenant(e.target.value)}
              >
                {tenants.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            onClick={leave}
            disabled={pending}
          >
            {t.leave}
          </button>
        </div>
      </header>

      <main className="nx-main nx-main--wide nx-rise" key={tenantId ?? reloadKey}>
        <div className="nx-main__frame">
        {tab === "dashboard" ? <DashboardPanel /> : null}
        {tab === "services" ? (
          <ServicesHubPanel tenantId={tenantId} />
        ) : null}

        {tab === "session" ? (
          <section className="nx-session">
            <p className="nx-dash-badge">{t.navSession}</p>
            <h1>{t.workspaceTitle}</h1>
            <p className="nx-lede">{t.workspaceLede}</p>

            {error ? (
              <p className="nx-error" role="alert" style={{ marginTop: "1.25rem" }}>
                {error}
              </p>
            ) : null}

            {me ? (
              <dl className="nx-metrics">
                <div className="nx-metric">
                  <dt>{t.tenantLabel}</dt>
                  <dd>
                    {activeTenant
                      ? `${activeTenant.name} (${me.tenant_id})`
                      : me.tenant_id}
                  </dd>
                  <button
                    type="button"
                    className="nx-copy"
                    onClick={() => copyValue("tenant", me.tenant_id)}
                  >
                    {copied === "tenant" ? t.copied : t.copy}
                  </button>
                </div>
                <div className="nx-metric">
                  <dt>{t.userLabel}</dt>
                  <dd>
                    {me.name || "—"} ({me.user_id})
                  </dd>
                  <button
                    type="button"
                    className="nx-copy"
                    onClick={() => copyValue("user", String(me.user_id))}
                  >
                    {copied === "user" ? t.copied : t.copy}
                  </button>
                </div>
                <div className="nx-metric">
                  <dt>{t.emailLabel}</dt>
                  <dd data-plain="true">{me.email || "—"}</dd>
                  <button
                    type="button"
                    className="nx-copy"
                    onClick={() => copyValue("email", me.email)}
                  >
                    {copied === "email" ? t.copied : t.copy}
                  </button>
                </div>
                <div className="nx-metric">
                  <dt>Service</dt>
                  <dd data-plain="true">{me.service}</dd>
                  <span />
                </div>
                <div className="nx-metric">
                  <dt>Realtime</dt>
                  <dd data-plain="true">{roomStatus}</dd>
                  <span />
                </div>
                {activeTenant ? (
                  <div className="nx-metric">
                    <dt>Role</dt>
                    <dd data-plain="true">{activeTenant.role}</dd>
                    <span />
                  </div>
                ) : null}
              </dl>
            ) : !error ? (
              <p className="nx-loading">{t.loadingContext}</p>
            ) : null}
          </section>
        ) : null}
        </div>
      </main>

      <Suspense fallback={null}>
        <WorkspaceFooter roomStatus={roomStatus} roomOk={roomOk} />
      </Suspense>
    </div>
  );
}
