import type { FastifyInstance } from 'fastify';
import { requireRole, type MetricsRegistry } from '@nexus-one/satellite-kit';
import { z } from 'zod';
import type { AccountStore } from './accounts/store.js';
import type { AccountRecord } from './accounts/types.js';

const JOURNEYS = [
  { id: 'onboarding', name: 'Onboarding', stages: ['welcome', 'verify', 'first_ticket'] },
  { id: 'renewal', name: 'Renovação', stages: ['nudge', 'offer', 'confirm'] },
] as const;

const accountBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  segment: z.enum(['enterprise', 'smb']),
  channel: z.enum(['direct', 'partner']),
  mrr_minor: z.number().int().min(0).max(1_000_000_000_000),
  owner: z.string().trim().min(1).max(80),
  touches: z.number().int().min(0).max(10_000).optional(),
  primary_contact_email: z
    .string()
    .trim()
    .email()
    .max(180)
    .nullable()
    .optional(),
});

const accountPatchSchema = accountBodySchema.partial();

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 50;

function clampLimit(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_PAGE_SIZE;
  return Math.min(MAX_PAGE_SIZE, Math.trunc(n));
}

function clampOffset(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.trunc(n);
}

/**
 * Security review P1 (2nd pass) — CRM mutation routes only checked `principal.tenantId`, so
 * any authenticated member of the tenant (not just owner/admin/agent) could create, edit, or
 * delete accounts via a direct API call, regardless of what the UI chose to show/hide. The UI
 * hiding a button is not authorization; the server must enforce it.
 *
 * SRP review (R6) — KNOWN MODEL GAP: unlike tickets/workflows/knowledge/billing/alerts, CRM
 * accounts have NO entry in PermissionCapability, so this is the one domain still gated by
 * role alone — a permission_profile cannot narrow it. Adding `accounts.manage` would be a
 * BREAKING change for existing profiles (no profile created before it exists could list it,
 * so every tenant already using profiles would instantly lose CRM access), hence a product
 * decision, not a refactor. Using the kit's `requireRole` keeps the role list and the denial
 * payload shared, so promoting this to `requireCapability('accounts.manage')` later is a
 * one-word change here.
 */
const requireAccountsManage = (action: string) =>
  requireRole({ message: `Only owner/admin/agent can ${action} CRM accounts.` });

function serializeAccount(row: AccountRecord) {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    name: row.name,
    segment: row.segment,
    channel: row.channel,
    mrr_minor: row.mrr_minor,
    owner: row.owner,
    touches: row.touches,
    primary_contact_email: row.primary_contact_email,
    health: row.health,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export type CxRouteDeps = {
  accounts: AccountStore;
};

export function registerCxRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  deps: CxRouteDeps,
): void {
  app.get('/api/v1/cx/journeys', async (request) => {
    metrics.incDomainOp();
    return {
      data: JOURNEYS,
      tenant_id: request.principal?.tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get('/api/v1/cx/summary', async (request) => {
    metrics.incDomainOp();
    const tenantId = request.principal!.tenantId;
    const { total, risk } = deps.accounts.summaryByTenant(tenantId);
    return {
      nps: 42,
      csat: 3.8,
      open_journeys: JOURNEYS.length,
      accounts: total,
      churn_risk: risk,
      tenant_id: tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get('/api/v1/cx/accounts', async (request, reply) => {
    metrics.incDomainOp();
    const tenantId = request.principal!.tenantId;
    const query = request.query as { limit?: string; offset?: string };
    const limit = clampLimit(query.limit);
    const offset = clampOffset(query.offset);
    const rows = deps.accounts.listByTenant(tenantId, { limit, offset });
    const total = deps.accounts.countByTenant(tenantId);
    return reply.send({
      data: rows.map(serializeAccount),
      meta: { limit, offset, total, has_more: offset + rows.length < total },
    });
  });

  app.post('/api/v1/cx/accounts', { preHandler: requireAccountsManage('create') }, async (request, reply) => {
    metrics.incDomainOp();
    const parsed = accountBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    const row = deps.accounts.create(request.principal!.tenantId, parsed.data);
    return reply.status(201).send(serializeAccount(row));
  });

  app.patch('/api/v1/cx/accounts/:accountId', { preHandler: requireAccountsManage('edit') }, async (request, reply) => {
    metrics.incDomainOp();
    const { accountId } = request.params as { accountId: string };
    const parsed = accountPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    const row = deps.accounts.update(
      request.principal!.tenantId,
      accountId,
      parsed.data,
    );
    if (!row) {
      return reply.status(404).send({
        message: 'Account not found.',
        error: 'NOT_FOUND',
      });
    }
    return reply.send(serializeAccount(row));
  });

  app.delete('/api/v1/cx/accounts/:accountId', { preHandler: requireAccountsManage('delete') }, async (request, reply) => {
    metrics.incDomainOp();
    const { accountId } = request.params as { accountId: string };
    const ok = deps.accounts.remove(request.principal!.tenantId, accountId);
    if (!ok) {
      return reply.status(404).send({
        message: 'Account not found.',
        error: 'NOT_FOUND',
      });
    }
    return reply.status(204).send();
  });
}
