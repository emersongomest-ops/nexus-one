/**
 * Notification template catalog for Alertas enqueue UI (mirrors notification service allowlist).
 * Catalog-only — no free-text templates (SSTI / injection risk on email render path).
 */

export const NOTIFICATION_TEMPLATE_IDS = [
  'ops_manual',
  'welcome',
  'alert',
  'password_reset',
  'generic',
  'ticket_sla_breached',
] as const;

export type NotificationTemplateId = (typeof NOTIFICATION_TEMPLATE_IDS)[number];

export const DEFAULT_NOTIFICATION_TEMPLATE: NotificationTemplateId = 'ops_manual';

const ALLOWED = new Set<string>(NOTIFICATION_TEMPLATE_IDS);

export function isAllowedNotificationTemplate(id: string): id is NotificationTemplateId {
  return ALLOWED.has(id.trim().toLowerCase());
}

export function normalizeNotificationTemplate(
  raw: string | undefined,
): NotificationTemplateId {
  const key = (raw ?? DEFAULT_NOTIFICATION_TEMPLATE).trim().toLowerCase();
  if (isAllowedNotificationTemplate(key)) return key;
  return DEFAULT_NOTIFICATION_TEMPLATE;
}

/** Maps catalog id → i18n message key on Messages */
export const NOTIFICATION_TEMPLATE_LABEL_KEYS = {
  ops_manual: 'notificationsTemplateOpsManual',
  welcome: 'notificationsTemplateWelcome',
  alert: 'notificationsTemplateAlert',
  password_reset: 'notificationsTemplatePasswordReset',
  generic: 'notificationsTemplateGeneric',
  ticket_sla_breached: 'notificationsTemplateTicketSla',
} as const satisfies Record<
  NotificationTemplateId,
  | 'notificationsTemplateOpsManual'
  | 'notificationsTemplateWelcome'
  | 'notificationsTemplateAlert'
  | 'notificationsTemplatePasswordReset'
  | 'notificationsTemplateGeneric'
  | 'notificationsTemplateTicketSla'
>;
