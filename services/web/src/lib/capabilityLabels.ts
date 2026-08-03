import type { Messages } from "@/lib/i18n";

const CAPABILITY_KEYS: Record<string, keyof Messages> = {
  "tickets.manage": "capabilityTicketsManage",
  "team.manage": "capabilityTeamManage",
  "billing.manage": "capabilityBillingManage",
  "workflows.manage": "capabilityWorkflowsManage",
  "alerts.send": "capabilityAlertsSend",
  "knowledge.manage": "capabilityKnowledgeManage",
  "diagnostics.view": "capabilityDiagnosticsView",
  "permissions.manage": "capabilityPermissionsManage",
};

/** Maps backend capability slugs to readable labels (i18n when available). */
export function capabilityLabel(cap: string, t: Messages): string {
  const key = CAPABILITY_KEYS[cap];
  return key ? t[key] : cap;
}
