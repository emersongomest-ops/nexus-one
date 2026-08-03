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
  | "agent"
  | "knowledge"
  | "ai"
  | "account"
  | "diagnostics";

export type NavItem = { id: WorkspaceTab; label: string };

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
  navDiagnostics: string;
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
    { id: "dashboard", label: t.navDashboard },
    { id: "accounts", label: t.navAccounts },
    { id: "tickets", label: t.navTickets },
    { id: "kanban", label: t.navKanban },
    { id: "gmud", label: t.navGmud },
    { id: "agent", label: t.navAgent },
    { id: "knowledge", label: t.navKnowledge },
    ...(opts.showAi ? [{ id: "ai" as const, label: t.navAi }] : []),
  ];
}

export function buildMoreNavSections(
  t: NavCopy,
  opts: { showAdmin: boolean; showDiagnostics: boolean },
): MoreNavSection[] {
  const sections: MoreNavSection[] = [
    {
      id: "ops",
      label: t.navMoreOps,
      items: [
        { id: "ops-teams", label: t.navOpsTeams },
        { id: "ops-sectors", label: t.navOpsSectors },
        { id: "approver-groups", label: t.navApproverGroups },
      ],
    },
  ];

  if (opts.showAdmin) {
    sections.push({
      id: "admin",
      label: t.navMoreAdmin,
      items: [
        { id: "team", label: t.navTeam },
        { id: "permissions", label: t.navPermissions },
        { id: "billing", label: t.navBilling },
        { id: "workflows", label: t.navWorkflows },
        { id: "notifications", label: t.navNotifications },
        { id: "audit", label: t.navAudit },
      ],
    });
  }

  if (opts.showDiagnostics) {
    sections.push({
      id: "system",
      label: t.navMoreSystem,
      items: [{ id: "diagnostics", label: t.navDiagnostics }],
    });
  }

  return sections.filter((s) => s.items.length > 0);
}

export function flattenMoreNav(sections: MoreNavSection[]): NavItem[] {
  return sections.flatMap((s) => s.items);
}
