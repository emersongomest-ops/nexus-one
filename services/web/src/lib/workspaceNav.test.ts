import { describe, expect, it } from "vitest";
import {
  buildMoreNavSections,
  buildPrimaryNav,
  flattenMoreNav,
} from "./workspaceNav";

const t = {
  navDashboard: "Dash",
  navAccounts: "Accounts",
  navTickets: "Tickets",
  navKanban: "Kanban",
  navGmud: "GMUD",
  navAgent: "Agent",
  navKnowledge: "Base",
  navAi: "AI",
  navOpsTeams: "Teams",
  navOpsSectors: "Sectors",
  navApproverGroups: "Approvers",
  navTeam: "Members",
  navPermissions: "Permissions",
  navBilling: "Billing",
  navWorkflows: "Workflows",
  navNotifications: "Notifications",
  navAudit: "Audit",
  navAppLogs: "App logs",
  navDiagnostics: "Diagnostics",
  navTenants: "Environments",
  navMoreOps: "Ops",
  navMoreAdmin: "Admin",
  navMoreSystem: "System",
};

describe("workspaceNav (T5 Mais)", () => {
  it("primary keeps product tabs; AI optional", () => {
    expect(buildPrimaryNav(t, { showAi: false }).map((i) => i.id)).not.toContain(
      "ai",
    );
    expect(buildPrimaryNav(t, { showAi: true }).map((i) => i.id)).toContain("ai");
    expect(buildPrimaryNav(t, { showAi: true }).map((i) => i.id)).toContain(
      "knowledge",
    );
    expect(
      buildPrimaryNav(t, { showAi: true }).every((i) => typeof i.icon === "string"),
    ).toBe(true);
  });

  it("Mais groups ops / admin / diagnostics", () => {
    const member = buildMoreNavSections(t, {
      showAdmin: false,
      showDiagnostics: false,
    });
    expect(member.map((s) => s.id)).toEqual(["ops"]);
    expect(flattenMoreNav(member).map((i) => i.id)).toEqual([
      "ops-teams",
      "ops-sectors",
      "approver-groups",
    ]);

    const admin = buildMoreNavSections(t, {
      showAdmin: true,
      showDiagnostics: true,
      showPlatformSuper: true,
    });
    expect(admin.map((s) => s.id)).toEqual(["ops", "admin", "system"]);
    expect(flattenMoreNav(admin).map((i) => i.id)).toContain("diagnostics");
    expect(flattenMoreNav(admin).map((i) => i.id)).toContain("app-logs");
    expect(flattenMoreNav(admin).map((i) => i.id)).toContain("tenants");
    expect(flattenMoreNav(admin).map((i) => i.id)).toContain("billing");
    expect(flattenMoreNav(admin).map((i) => i.id)).toContain("audit");
  });
});
