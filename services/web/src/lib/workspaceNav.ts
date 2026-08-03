export type WorkspaceTab =
  | "dashboard"
  | "accounts"
  | "tickets"
  | "kanban"
  | "gmud"
  | "ops-teams"
  | "ops-sectors"
  | "approver-groups"
  | "team"
  | "permissions"
  | "billing"
  | "workflows"
  | "notifications"
  | "audit"
  | "app-logs"
  | "agent"
  | "knowledge"
  | "ai"
  | "account"
  | "diagnostics"
  | "tenants";

export type NavItem = { id: WorkspaceTab; label: string; icon: string };

export type MoreNavSection = {
  id: "ops" | "admin" | "system";
  label: string;
  items: NavItem[];
};

type NavCopy = {
  navDashboard: string;
  navAccounts: string;
  navTickets: string;
  navKanban: string;
  navGmud: string;
  navAgent: string;
  navKnowledge: string;
  navAi: string;
  navOpsTeams: string;
  navOpsSectors: string;
  navApproverGroups: string;
  navTeam: string;
  navPermissions: string;
  navBilling: string;
  navWorkflows: string;
  navNotifications: string;
  navAudit: string;
  navAppLogs: string;
  navDiagnostics: string;
  navTenants: string;
  navMoreOps: string;
  navMoreAdmin: string;
  navMoreSystem: string;
};

/**
 * Pure nav builders for workspace shell (T5) — keep Mais grouped and testable.
 */
export function buildPrimaryNav(
  t: NavCopy,
  opts: { showAi: boolean },
): NavItem[] {
  return [
    { id: "dashboard", label: t.navDashboard, icon: "dashboard" },
    { id: "accounts", label: t.navAccounts, icon: "accounts" },
    { id: "tickets", label: t.navTickets, icon: "tickets" },
    { id: "kanban", label: t.navKanban, icon: "kanban" },
    { id: "gmud", label: t.navGmud, icon: "gmud" },
    { id: "agent", label: t.navAgent, icon: "agent" },
    { id: "knowledge", label: t.navKnowledge, icon: "knowledge" },
    ...(opts.showAi ? [{ id: "ai" as const, label: t.navAi, icon: "ai" }] : []),
  ];
}

export function buildMoreNavSections(
  t: NavCopy,
  opts: {
    showAdmin: boolean;
    showDiagnostics: boolean;
    showPlatformSuper?: boolean;
    showAppLogs?: boolean;
  },
): MoreNavSection[] {
  const sections: MoreNavSection[] = [
    {
      id: "ops",
      label: t.navMoreOps,
      items: [
        { id: "ops-teams", label: t.navOpsTeams, icon: "ops-teams" },
        { id: "ops-sectors", label: t.navOpsSectors, icon: "ops-sectors" },
        {
          id: "approver-groups",
          label: t.navApproverGroups,
          icon: "approver-groups",
        },
      ],
    },
  ];

  if (opts.showAdmin) {
    sections.push({
      id: "admin",
      label: t.navMoreAdmin,
      items: [
        { id: "team", label: t.navTeam, icon: "team" },
        { id: "permissions", label: t.navPermissions, icon: "permissions" },
        { id: "billing", label: t.navBilling, icon: "billing" },
        { id: "workflows", label: t.navWorkflows, icon: "workflows" },
        { id: "notifications", label: t.navNotifications, icon: "notifications" },
        { id: "audit", label: t.navAudit, icon: "audit" },
      ],
    });
  }

  const systemItems: NavItem[] = [];
  if (opts.showDiagnostics) {
    systemItems.push({
      id: "diagnostics",
      label: t.navDiagnostics,
      icon: "diagnostics",
    });
  }
  if (opts.showAppLogs ?? opts.showDiagnostics) {
    systemItems.push({
      id: "app-logs",
      label: t.navAppLogs,
      icon: "app-logs",
    });
  }
  if (opts.showPlatformSuper) {
    systemItems.push({ id: "tenants", label: t.navTenants, icon: "tenants" });
  }
  if (systemItems.length > 0) {
    sections.push({
      id: "system",
      label: t.navMoreSystem,
      items: systemItems,
    });
  }

  return sections.filter((s) => s.items.length > 0);
}

export function flattenMoreNav(sections: MoreNavSection[]): NavItem[] {
  return sections.flatMap((s) => s.items);
}
