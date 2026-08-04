import { hasCapability, type AuthPrincipal } from '@nexus-one/satellite-kit';

/**
 * B3 R5-01 — real enforcement for PermissionCapability.AlertsSend ('alerts.send'), not just
 * a front-end hint. Kept as a pure function (no Fastify types) so the exact gate used by the
 * POST /api/v1/alerts route is unit-testable without the HTTP harness this service still
 * lacks (see tests/alertsRoutes.test.ts) — index.ts must call this, not re-implement it.
 */
export const ALERT_SEND_ROLES = ['owner', 'admin', 'agent'] as const;

export type AlertSendActor = Pick<AuthPrincipal, 'role' | 'capabilities'>;

export type AlertSendDecision =
  | { allowed: true }
  | { allowed: false; reason: 'ROLE'; message: string }
  | { allowed: false; reason: 'CAPABILITY'; message: string };

/**
 * Role ceiling (owner/admin/agent) AND, when the actor's membership carries a permission
 * profile, that profile must additionally list 'alerts.send' — mirrors
 * App\Support\Authz\MembershipCapabilityChecker::allows() on the Core side.
 */
export function canSendAlert(actor: AlertSendActor): AlertSendDecision {
  if (!ALERT_SEND_ROLES.includes(actor.role as (typeof ALERT_SEND_ROLES)[number])) {
    return {
      allowed: false,
      reason: 'ROLE',
      message: 'Only owner/admin/agent can send alerts.',
    };
  }
  if (!hasCapability(actor.capabilities, 'alerts.send')) {
    return {
      allowed: false,
      reason: 'CAPABILITY',
      message: 'Your permission profile does not grant alerts.send; cannot send alerts.',
    };
  }
  return { allowed: true };
}
