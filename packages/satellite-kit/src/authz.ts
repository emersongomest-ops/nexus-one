import type { FastifyReply, FastifyRequest } from 'fastify';
import { hasCapability, type AuthPrincipal } from './auth.js';

/**
 * SRP/DRY review (R6 follow-up) — every satellite had grown its own private copy of the same
 * decision: `canManageTickets`, `canManageBoards`, `canManageGmud`, `canManageWorkflows`,
 * `canManageKnowledge`, `canManageAccounts`, `canSendAlert`. Six near-identical functions
 * re-declaring the same role trio and the same `role AND hasCapability` composition, each one
 * a separate place to forget a capability — which is exactly how `boards.ts`/`gmuds.ts` were
 * missed when `tickets.ts` was wired up. The rule belongs in one place; services declare
 * WHICH capability they need, not HOW the check is composed.
 */

/**
 * The staff ceiling shared by every "manage" gate in the platform: a plain `member` never
 * manages, regardless of capabilities (capabilities narrow a role, they never grant one).
 */
export const STAFF_ROLES = ['owner', 'admin', 'agent'] as const;

export type CapabilityActor = Pick<AuthPrincipal, 'role' | 'capabilities'>;

export type CapabilityGateOptions = {
  /** Defaults to {@link STAFF_ROLES}. Pass a narrower list for stricter routes. */
  roles?: readonly string[];
  /** Message sent on denial — keep the service's existing wording to avoid UI churn. */
  message?: string;
  /** Error code sent on denial. Defaults to `FORBIDDEN`. */
  code?: string;
};

/**
 * The one authorization rule: the actor's role must be within the ceiling AND, when their
 * active membership carries a permission_profile, that profile must list `capability`.
 *
 * `hasCapability` treats `capabilities === undefined` (no profile assigned) as unrestricted,
 * so tenants that never adopted profiles keep pure role-based behavior. A profile can only
 * ever narrow what the role already allows — it never grants anything.
 */
export function allowsCapability(
  actor: CapabilityActor | undefined,
  capability: string,
  roles: readonly string[] = STAFF_ROLES,
): boolean {
  const role = actor?.role;
  if (role === undefined || !roles.includes(role)) {
    return false;
  }

  return hasCapability(actor?.capabilities, capability);
}

/**
 * Fastify `preHandler` enforcing {@link allowsCapability}, so routes declare their gate in the
 * route definition instead of repeating an if/return block in every handler body (it was
 * repeated 10x in boards.ts alone — one silent edit away from an unguarded endpoint).
 *
 * Must run after the auth hook that populates `request.principal`; `registerAuth` uses a
 * `preHandler` hook, and Fastify runs instance-level hooks before route-level ones.
 */
export function requireCapability(capability: string, options: CapabilityGateOptions = {}) {
  const { roles = STAFF_ROLES, code = 'FORBIDDEN' } = options;
  const message =
    options.message ?? `Requires role ${roles.join('/')} and the ${capability} capability.`;

  return async function capabilityGate(request: FastifyRequest, reply: FastifyReply) {
    if (allowsCapability(request.principal, capability, roles)) {
      return;
    }

    return reply.status(403).send({
      message,
      error: code,
      correlation_id: request.correlationId,
    });
  };
}

/**
 * Role-ceiling-only gate, for domains that do not have a PermissionCapability yet (today:
 * customer-experience's CRM accounts). Same shape and same denial payload as
 * {@link requireCapability}, so promoting one of these to a real capability later is a
 * one-word change at the call site rather than a rewrite.
 *
 * Prefer {@link requireCapability} for anything covered by the capability model.
 */
export function requireRole(options: Omit<CapabilityGateOptions, 'roles'> & { roles?: readonly string[] } = {}) {
  const { roles = STAFF_ROLES, code = 'FORBIDDEN' } = options;
  const message = options.message ?? `Requires role ${roles.join('/')}.`;

  return async function roleGate(request: FastifyRequest, reply: FastifyReply) {
    const role = request.principal?.role;
    if (role !== undefined && roles.includes(role)) {
      return;
    }

    return reply.status(403).send({
      message,
      error: code,
      correlation_id: request.correlationId,
    });
  };
}
