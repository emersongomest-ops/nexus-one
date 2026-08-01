"use client";

import { Suspense, useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type Echo from "laravel-echo";
import { AccountPanel } from "@/components/AccountPanel";
import { AccountsPanel } from "@/components/AccountsPanel";
import { AiAssistPanel } from "@/components/AiAssistPanel";
import { BillingPanel } from "@/components/BillingPanel";
import { BrandMesh } from "@/components/BrandMesh";
import { ChatWidget } from "@/components/ChatWidget";
import { DashboardPanel } from "@/components/DashboardPanel";
import { KnowledgePanel } from "@/components/KnowledgePanel";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ServicesHubPanel } from "@/components/ServicesHubPanel";
import { TeamPanel } from "@/components/TeamPanel";
import { TicketsPanel } from "@/components/TicketsPanel";
import { WorkflowsPanel } from "@/components/WorkflowsPanel";
import { WorkspaceFooter } from "@/components/WorkspaceFooter";
import {
  ApiError,
  canManageTenant,
  canUseAiAssist,
  fetchMe,
  logout,
  type TenantSummary,
} from "@/lib/api";
import { createEchoClient, tenantChannel } from "@/lib/echo";
import {
  clearSession,
  getAccessToken,
  getTenantId,
  getTenants,
  setTenantId,
} from "@/lib/session";

type Tab =
  | "dashboard"
  | "accounts"
  | "tickets"
  | "knowledge"
  | "team"
  | "billing"
  | "workflows"
  | "notifications"
  | "ai"
  | "account"
  | "diagnostics";

export default function WorkspacePage() {
  const router = useRouter();
  const { t } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [tenantId, setTenantIdState] = useState<string | null>(null);
  const [tenants, setTenantsState] = useState<TenantSummary[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState("idle");
  const [roomOk, setRoomOk] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const leave = useCallback(() => {
    const token = getAccessToken();
    clearSession();
    router.replace("/");
    if (token) {
      void logout({ token }).catch(() => undefined);
    }
  }, [router]);

  const switchTenant = useCallback((nextId: string) => {
    if (!nextId || nextId === getTenantId()) return;
    setTenantId(nextId);
    setTenantIdState(nextId);
    setRole(getTenants().find((row) => row.id === nextId)?.role ?? null);
    setRoomStatus("idle");
    setRoomOk(false);
    setReloadKey((k) => k + 1);
    setTab("dashboard");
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
    setRole(knownTenants.find((row) => row.id === activeTenant)?.role ?? null);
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
        setRole(profile.role);

        if (!process.env.NEXT_PUBLIC_REVERB_KEY) {
          setRoomStatus(t.roomReverbMissing);
          setRoomOk(false);
          return;
        }

        echo = createEchoClient({ accessToken: token, tenantId: activeTenant });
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
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearSession();
          router.replace("/");
        }
      }
    })();

    return () => {
      cancelled = true;
      echo?.disconnect();
    };
  }, [router, tenantId, reloadKey, t]);

  useEffect(() => {
    if (
      (tab === "diagnostics" ||
        tab === "team" ||
        tab === "billing" ||
        tab === "workflows" ||
        tab === "notifications" ||
        tab === "ai") &&
      !canManageTenant(role)
    ) {
      setTab("dashboard");
    }
  }, [tab, role]);

  const showAdmin = canManageTenant(role);
  const showAi = canUseAiAssist(role);

  return (
    <div className="nx-shell nx-fade">
      <div className="nx-shell__atmosphere" aria-hidden>
        <div className="nx-shell__noise" />
        <div className="nx-shell__glow" />
        <BrandMesh className="nx-shell__mesh" />
      </div>
      <header className="nx-topbar">
        <div className="nx-topbar-chrome">
          <p className="nx-topbar-brand">
            <span className="nx-topbar-brand__mark" aria-hidden />
            Nexus <span>One</span>
          </p>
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
              onClick={() => startTransition(() => leave())}
              disabled={pending}
            >
              {t.leave}
            </button>
          </div>
        </div>
        <nav className="nx-nav" aria-label="Workspace">
          {(
            [
              ["dashboard", t.navDashboard],
              ["accounts", t.navAccounts],
              ["tickets", t.navTickets],
              ["knowledge", t.navKnowledge],
              ...(showAdmin ? ([["team", t.navTeam]] as const) : []),
              ...(showAdmin ? ([["billing", t.navBilling]] as const) : []),
              ...(showAdmin ? ([["workflows", t.navWorkflows]] as const) : []),
              ...(showAdmin
                ? ([["notifications", t.navNotifications]] as const)
                : []),
              ...(showAi ? ([["ai", t.navAi]] as const) : []),
              ["account", t.navAccount],
              ...(showAdmin
                ? ([["diagnostics", t.navDiagnostics]] as const)
                : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="nx-nav__item"
              data-active={tab === id}
              data-testid={`nav-${id}`}
              onClick={() => setTab(id as Tab)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="nx-main nx-main--wide nx-rise" key={`${tenantId}-${reloadKey}`}>
        <div className="nx-main__frame">
          {tab === "dashboard" ? <DashboardPanel /> : null}
          {tab === "accounts" ? <AccountsPanel /> : null}
          {tab === "tickets" ? <TicketsPanel /> : null}
          {tab === "knowledge" ? <KnowledgePanel /> : null}
          {tab === "team" ? <TeamPanel /> : null}
          {tab === "billing" ? <BillingPanel /> : null}
          {tab === "workflows" ? <WorkflowsPanel /> : null}
          {tab === "notifications" ? <NotificationsPanel /> : null}
          {tab === "ai" ? <AiAssistPanel /> : null}
          {tab === "account" ? (
            <AccountPanel onOpenDiagnostics={() => setTab("diagnostics")} />
          ) : null}
          {tab === "diagnostics" ? (
            <ServicesHubPanel
              tenantId={tenantId}
              onOpenProduct={(next) => setTab(next)}
            />
          ) : null}
        </div>
      </main>

      <Suspense fallback={null}>
        <WorkspaceFooter roomStatus={roomStatus} roomOk={roomOk} />
      </Suspense>
      <ChatWidget />
    </div>
  );
}
