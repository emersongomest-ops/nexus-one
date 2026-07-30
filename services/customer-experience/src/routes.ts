import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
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
    const accounts = deps.accounts.listByTenant(tenantId);
    const risk = accounts.filter((a) => a.health === 'risk').length;
    return {
      nps: 42,
      csat: 3.8,
      open_journeys: JOURNEYS.length,
      accounts: accounts.length,
      churn_risk: risk,
      tenant_id: tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get('/api/v1/cx/accounts', async (request, reply) => {
    metrics.incDomainOp();
    const tenantId = request.principal!.tenantId;
    const rows = deps.accounts.listByTenant(tenantId);
    return reply.send({ data: rows.map(serializeAccount) });
  });

  app.post('/api/v1/cx/accounts', async (request, reply) => {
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

  app.patch('/api/v1/cx/accounts/:accountId', async (request, reply) => {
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

  app.delete('/api/v1/cx/accounts/:accountId', async (request, reply) => {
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
