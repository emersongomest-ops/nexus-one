/**
 * ADR-NX-041 — allowlisted notification templates for enqueue (lab + product).
 * Internal paths (chat_dm:*, etc.) bypass enqueue and use OutboxStore directly.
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

const ALLOWED = new Set<string>(NOTIFICATION_TEMPLATE_IDS);

export function normalizeEnqueueTemplate(raw: string | undefined): string {
  return (raw ?? 'generic').trim().toLowerCase() || 'generic';
}

export function isAllowedEnqueueTemplate(template: string): boolean {
  return ALLOWED.has(normalizeEnqueueTemplate(template));
}

export function assertAllowedEnqueueTemplate(
  template: string | undefined,
): NotificationTemplateId | 'generic' {
  const key = normalizeEnqueueTemplate(template);
  if (!ALLOWED.has(key)) {
    throw new Error('INVALID_TEMPLATE');
  }
  return key as NotificationTemplateId;
}

/** Email render catalog — keys must stay in sync with NOTIFICATION_TEMPLATE_IDS where applicable. */
export const EMAIL_TEMPLATE_CATALOG: Record<
  string,
  { subject: string; text: string }
> = {
  welcome: {
    subject: 'Welcome to Nexus One',
    text: 'Your Nexus One account is ready.',
  },
  alert: {
    subject: 'Nexus One alert',
    text: 'An alert was raised for your tenant.',
  },
  password_reset: {
    subject: 'Password reset',
    text: 'Use the link from the Core password-reset flow to continue.',
  },
  ops_manual: {
    subject: 'Nexus One manual notification',
    text: 'Manual lab notification from the Alertas panel.',
  },
  ticket_sla_breached: {
    subject: 'Ticket SLA breached',
    text: 'A ticket has exceeded its SLA threshold.',
  },
  generic: {
    subject: 'Nexus One notification',
    text: 'You have a new notification.',
  },
};
