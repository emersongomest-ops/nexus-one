import { hasCapability, STAFF_ROLES, type CapabilityActor } from '@nexus-one/satellite-kit';

/**
 * B3 R5-01 — real enforcement for PermissionCapability.AlertsSend ('alerts.send'), not just
 * a front-end hint. Kept as a pure function (no Fastify types) so the exact gate used by the
 * POST /api/v1/alerts route is unit-testable without the HTTP harness this service still
 * lacks (see tests/alertsRoutes.test.ts) — index.ts must call this, not re-implement it.
 *
 * SRP review (R6) — this deliberately does NOT collapse into satellite-kit's
 * `requireCapability`: unlike the other satellites, this gate has to say WHY it denied
 * (wrong role vs. profile missing the capability) so the API can return distinct messages.
 * What it no longer owns is the role list itself, which is now the platform-wide STAFF_ROLES.
 */
export const ALERT_SEND_ROLES = STAFF_ROLES;

export type AlertSendActor = CapabilityActor;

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
