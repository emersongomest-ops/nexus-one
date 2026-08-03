"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import type Echo from "laravel-echo";
import { AgentHubPanel } from "@/components/AgentHubPanel";
import { AccountPanel } from "@/components/AccountPanel";
import { AccountsPanel } from "@/components/AccountsPanel";
import { AiAssistPanel } from "@/components/AiAssistPanel";
import { BillingPanel } from "@/components/BillingPanel";
import { BrandMesh } from "@/components/BrandMesh";
import { ChatWidget } from "@/components/ChatWidget";
import { DashboardPanel } from "@/components/DashboardPanel";
import { KnowledgePanel } from "@/components/KnowledgePanel";
import { NamedOrgGroupPanel } from "@/components/NamedOrgGroupPanel";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { PermissionsPanel } from "@/components/PermissionsPanel";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ServicesHubPanel } from "@/components/ServicesHubPanel";
import { TeamPanel } from "@/components/TeamPanel";
import { TicketsPanel } from "@/components/TicketsPanel";
import { WorkKanbanPanel } from "@/components/WorkKanbanPanel";
import { GmudEntityPanel } from "@/components/GmudEntityPanel";
import { UserMenu } from "@/components/UserMenu";
import { WorkflowsPanel } from "@/components/WorkflowsPanel";
import { WorkspaceFooter } from "@/components/WorkspaceFooter";
import {
  ApiError,
  canManageTenant,
  canUseAiAssist,
  canUseDiagnostics,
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
  | "kanban"
  | "gmud"
  | "agent"
  | "knowledge"
  | "team"
  | "ops-teams"
  | "ops-sectors"
  | "approver-groups"
  | "permissions"
  | "billing"
  | "workflows"
  | "notifications"
  | "ai"
  | "account"
  | "diagnostics";

type NavItem = { id: Tab; label: string };

export default function WorkspacePage() {
  const router = useRouter();
  const { t, navLayout } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [tenantId, setTenantIdState] = useState<string | null>(null);
  const [tenants, setTenantsState] = useState<TenantSummary[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [platformSuper, setPlatformSuper] = useState(false);
  const [platformDiagnostics, setPlatformDiagnostics] = useState(false);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState("idle");
  const [roomOk, setRoomOk] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuId = useId();
  const moreWrapRef = useRef<HTMLDivElement>(null);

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
    setPlatformSuper(false);
    setPlatformDiagnostics(false);
    setRoomStatus("idle");
    setRoomOk(false);
    setReloadKey((k) => k + 1);
    setTab("dashboard");
    setMoreOpen(false);
  }, []);

  const goTab = useCallback((id: Tab) => {
    setTab(id);
    setMoreOpen(false);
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
        setPlatformSuper(profile.platform_super);
        setPlatformDiagnostics(profile.platform_diagnostics);
        setUserName(profile.name ?? "");
        setUserEmail(profile.email ?? "");
        setUserAvatarUrl(profile.avatar_url ?? null);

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
    const showDiag = canUseDiagnostics({
      platformSuper,
      platformDiagnostics,
    });
    if (tab === "diagnostics" && !showDiag) {
      setTab("dashboard");
      return;
    }
    if (
      (tab === "team" ||
        tab === "permissions" ||
        tab === "billing" ||
        tab === "workflows" ||
        tab === "notifications" ||
        tab === "ai") &&
      !canManageTenant(role)
    ) {
      setTab("dashboard");
    }
  }, [tab, role, platformSuper, platformDiagnostics]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!moreWrapRef.current?.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const showAdmin = canManageTenant(role);
  const showAi = canUseAiAssist(role);
  const showDiagnostics = canUseDiagnostics({
    platformSuper,
    platformDiagnostics,
  });

  const primaryNav: NavItem[] = [
    { id: "dashboard", label: t.navDashboard },
    { id: "accounts", label: t.navAccounts },
    { id: "tickets", label: t.navTickets },
    { id: "kanban", label: t.navKanban },
    { id: "gmud", label: t.navGmud },
    { id: "agent", label: t.navAgent },
    { id: "knowledge", label: t.navKnowledge },
    ...(showAi ? [{ id: "ai" as const, label: t.navAi }] : []),
  ];

  const moreNav: NavItem[] = [
    { id: "ops-teams", label: t.navOpsTeams },
    { id: "ops-sectors", label: t.navOpsSectors },
    { id: "approver-groups", label: t.navApproverGroups },
    ...(showAdmin ? [{ id: "team" as const, label: t.navTeam }] : []),
    ...(showAdmin ? [{ id: "permissions" as const, label: t.navPermissions }] : []),
    ...(showAdmin ? [{ id: "billing" as const, label: t.navBilling }] : []),
    ...(showAdmin ? [{ id: "workflows" as const, label: t.navWorkflows }] : []),
    ...(showAdmin
      ? [{ id: "notifications" as const, label: t.navNotifications }]
      : []),
  ];

  const moreActive = moreNav.some((item) => item.id === tab);
  const shellClass =
    navLayout === "horizontal" ? "nx-shell nx-shell--top nx-fade" : "nx-shell nx-shell--rail nx-fade";

  const moreMenu = (
    <>
      {moreNav.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          className="nx-nav__item"
          data-active={tab === item.id}
          data-testid={`nav-${item.id}`}
          onClick={() => goTab(item.id)}
        >
          {item.label}
        </button>
      ))}
    </>
  );

  return (
    <div className={shellClass}>
      <div className="nx-shell__atmosphere" aria-hidden>
        <div className="nx-shell__noise" />
        <div className="nx-shell__glow" />
        <BrandMesh className="nx-shell__mesh" />
      </div>

      {navLayout === "vertical" ? (
      <aside className="nx-rail" aria-label={t.navWorkspace}>
        <nav className="nx-rail__nav">
          {primaryNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className="nx-rail__item"
              data-active={tab === item.id}
              data-testid={`nav-${item.id}`}
              onClick={() => goTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="nx-rail__more" ref={moreWrapRef}>
          <button
            type="button"
            className="nx-rail__more-btn"
            data-testid="nav-more"
            aria-expanded={moreOpen}
            aria-controls={moreMenuId}
            aria-haspopup="menu"
            data-active={moreActive}
            onClick={() => setMoreOpen((v) => !v)}
          >
            {t.navMore}
          </button>
          <div
            id={moreMenuId}
            className="nx-rail__menu"
            role="menu"
            hidden={!moreOpen}
          >
            {moreMenu}
          </div>
        </div>
      </aside>
      ) : null}

      <div className="nx-shell__column">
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
              <UserMenu
                name={userName}
                email={userEmail}
                avatarUrl={userAvatarUrl}
                leavePending={pending}
                onAccount={() => goTab("account")}
                onDiagnostics={showDiagnostics ? () => goTab("diagnostics") : undefined}
                onLeave={() => startTransition(() => leave())}
              />
            </div>
          </div>
          {navLayout === "horizontal" ? (
            <nav className="nx-topnav" aria-label={t.navWorkspace}>
              <div className="nx-topnav__nav">
                {primaryNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="nx-topnav__item"
                    data-active={tab === item.id}
                    data-testid={`nav-${item.id}`}
                    onClick={() => goTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="nx-topnav__more" ref={moreWrapRef}>
                <button
                  type="button"
                  className="nx-topnav__item nx-topnav__more-btn"
                  data-testid="nav-more"
                  aria-expanded={moreOpen}
                  aria-controls={moreMenuId}
                  aria-haspopup="menu"
                  data-active={moreActive}
                  onClick={() => setMoreOpen((v) => !v)}
                >
                  {t.navMore}
                </button>
                <div
                  id={moreMenuId}
                  className="nx-topnav__menu"
                  role="menu"
                  hidden={!moreOpen}
                >
                  {moreMenu}
                </div>
              </div>
            </nav>
          ) : null}
        </header>

        <main
          className="nx-main nx-main--wide nx-rise"
          key={`${tenantId}-${reloadKey}`}
        >
          <div className="nx-main__frame">
            {tab === "dashboard" ? <DashboardPanel /> : null}
            {tab === "accounts" ? <AccountsPanel /> : null}
            {tab === "tickets" ? <TicketsPanel mode="list" /> : null}
            {tab === "kanban" ? <WorkKanbanPanel /> : null}
            {tab === "gmud" ? <GmudEntityPanel /> : null}
            {tab === "agent" ? <AgentHubPanel /> : null}
            {tab === "knowledge" ? <KnowledgePanel /> : null}
            {tab === "team" ? <TeamPanel /> : null}
            {tab === "ops-teams" ? <NamedOrgGroupPanel kind="teams" /> : null}
            {tab === "ops-sectors" ? <NamedOrgGroupPanel kind="sectors" /> : null}
            {tab === "approver-groups" ? (
              <NamedOrgGroupPanel kind="groups" />
            ) : null}
            {tab === "permissions" ? <PermissionsPanel /> : null}
            {tab === "billing" ? <BillingPanel /> : null}
            {tab === "workflows" ? <WorkflowsPanel /> : null}
            {tab === "notifications" ? <NotificationsPanel role={role} /> : null}
            {tab === "ai" ? <AiAssistPanel /> : null}
            {tab === "account" ? <AccountPanel /> : null}
            {tab === "diagnostics" ? (
              <ServicesHubPanel
                tenantId={tenantId}
                onOpenProduct={(next) => goTab(next)}
              />
            ) : null}
          </div>
        </main>

        <Suspense fallback={null}>
          <WorkspaceFooter roomStatus={roomStatus} roomOk={roomOk} />
        </Suspense>
      </div>

      <ChatWidget />
    </div>
  );
}
