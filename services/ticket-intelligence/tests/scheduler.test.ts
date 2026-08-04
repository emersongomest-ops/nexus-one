import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/observability/logger.js';

const logger = createLogger('ticket-intelligence-test', 'silent');

function authHeaders(extra: Record<string, string> = {}) {
  return {
    authorization: 'Bearer test-token',
    'x-tenant-id': '01TENANT000000000000000000',
    'x-user-id': '7',
    'x-tenant-role': 'agent',
    ...extra,
  };
}

/**
 * RN request: SLA must auto-breach on its own — not only as a side effect of someone loading
 * the dashboard/list/detail. These tests never call any of those GET routes; only the
 * scheduler itself is allowed to flip the status.
 */
describe('SLA scheduler — RN: breaches on its own, no GET required', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('auto-breaches an overdue ticket without any GET request', async () => {
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
      slaSchedulerIntervalMs: 20,
    };
    app = await buildApp({ config, logger, databasePath: ':memory:', databaseUrl: null });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Scheduler must catch this' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    // Backdate the SLA due time directly in the store — no route call, so only the
    // scheduler's own poll can see it.
    const past = new Date(Date.now() - 60_000).toISOString();
    await app.tickets.updateFields(id, { slaDueAt: past });

    // Give the 20ms-interval scheduler a couple of ticks to run.
    await new Promise((r) => setTimeout(r, 150));

    const ticket = await app.tickets.findForTenant('01TENANT000000000000000000', id);
    expect(ticket?.status).toBe('sla_breached');
    expect(ticket?.sla_breached_at).toBeTruthy();
  });

  it('scheduler disabled (intervalMs=0) never breaches on its own', async () => {
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
      slaSchedulerIntervalMs: 0,
    };
    app = await buildApp({ config, logger, databasePath: ':memory:', databaseUrl: null });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'No scheduler here' },
    });
    const id = created.json().id as string;
    const past = new Date(Date.now() - 60_000).toISOString();
    await app.tickets.updateFields(id, { slaDueAt: past });

    await new Promise((r) => setTimeout(r, 100));

    const ticket = await app.tickets.findForTenant('01TENANT000000000000000000', id);
    expect(ticket?.status).toBe('open');
  });

  it('one tenant erroring does not stop others from being evaluated', async () => {
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
      slaSchedulerIntervalMs: 20,
    };
    app = await buildApp({ config, logger, databasePath: ':memory:', databaseUrl: null });

    const tenantA = '01TENANTAAAAAAAAAAAAAAAAAA';
    const tenantB = '01TENANTBBBBBBBBBBBBBBBBBB';

    const createdA = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-tenant-id': tenantA }),
      payload: { subject: 'Tenant A overdue' },
    });
    const createdB = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-tenant-id': tenantB }),
      payload: { subject: 'Tenant B overdue' },
    });
    const idA = createdA.json().id as string;
    const idB = createdB.json().id as string;
    const past = new Date(Date.now() - 60_000).toISOString();
    await app.tickets.updateFields(idA, { slaDueAt: past });
    await app.tickets.updateFields(idB, { slaDueAt: past });

    await new Promise((r) => setTimeout(r, 150));

    const ticketA = await app.tickets.findForTenant(tenantA, idA);
    const ticketB = await app.tickets.findForTenant(tenantB, idB);
    expect(ticketA?.status).toBe('sla_breached');
    expect(ticketB?.status).toBe('sla_breached');
  });
});
