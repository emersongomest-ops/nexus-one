import type { Messages } from "@/lib/i18n";

const OP_KEYS: Record<string, keyof Messages> = {
  eq: "wfOpEq",
  neq: "wfOpNeq",
  gt: "wfOpGt",
  gte: "wfOpGte",
  lt: "wfOpLt",
  lte: "wfOpLte",
};

const ACTION_KEYS: Record<string, keyof Messages> = {
  notify_ops: "wfActionNotifyOps",
  raise_priority: "wfActionRaisePriority",
  enqueue_notification: "wfActionEnqueueNotification",
  audit: "wfActionAudit",
  escalate_supervisor: "wfActionEscalateSupervisor",
};

/** Human-readable workflow comparison operator (i18n). */
export function wfOpLabel(op: string, t: Messages): string {
  const key = OP_KEYS[op];
  return key ? t[key] : op;
}

/** Human-readable workflow action type (i18n). */
export function wfActionLabel(action: string, t: Messages): string {
  const key = ACTION_KEYS[action];
  return key ? t[key] : action;
}
