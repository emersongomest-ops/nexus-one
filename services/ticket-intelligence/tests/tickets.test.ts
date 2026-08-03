import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/observability/logger.js';

const logger = createLogger('ticket-intelligence-test', 'silent');

async function makeApp(): Promise<FastifyInstance> {
  const config = {
    ...loadConfig({
      NEXUS_AUTH_MODE: 'dev',
      SERVICE_NAME: 'ticket-intelligence',
      DATABASE_URL: '',
    }),
    databasePath: ':memory:',
    databaseUrl: null,
    authMode: 'dev' as const,
  };
  return buildApp({ config, logger, databasePath: ':memory:', databaseUrl: null });
}

/** Default role is 'agent' (can manage tickets) — RBAC boundary itself is covered by the
 * dedicated 'member cannot mutate tickets' tests below, using role: 'member' explicitly. */
function authHeaders(extra: Record<string, string> = {}) {
  return {
    authorization: 'Bearer test-token',
    'x-tenant-id': '01TENANT000000000000000000',
    'x-user-id': '7',
    'x-tenant-role': 'agent',
    ...extra,
  };
}

describe('ticket-intelligence API', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /health and /up expose service (RNF-NX-005 O5)', async () => {
    app = await makeApp();
    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toMatchObject({ status: 'ok', service: 'ticket-intelligence' });

    const up = await app.inject({ method: 'GET', url: '/up' });
    expect(up.statusCode).toBe(200);
  });

  it('propagates correlation_id (RNF-NX-005 O1)', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-correlation-id': 'corr-fixed-1' },
    });
    expect(res.headers['x-correlation-id']).toBe('corr-fixed-1');
    expect(res.headers['x-service']).toBe('ticket-intelligence');
  });

  it('member creates and lists tickets', async () => {
    app = await makeApp();

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Printer offline' },
    });

    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      subject: 'Printer offline',
      description: '',
      theme: 'general',
      status: 'open',
      created_by: 7,
      tenant_id: '01TENANT000000000000000000',
    });
    expect(created.json().number).toMatch(/^TK-\d{4}-\d{4,}$/);
    expect(created.json().sla_due_at).toBeTruthy();

    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets',
      headers: authHeaders(),
    });

    expect(listed.statusCode).toBe(200);
    expect(listed.json().data).toHaveLength(1);
  });

  it('creates ticket with description/theme and accepts replies', async () => {
    app = await makeApp();

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: {
        subject: 'ERP timeout',
        description: 'Sync fails after 30s',
        theme: 'technical',
      },
    });
    expect(created.statusCode).toBe(201);
    const ticketId = created.json().id as string;
    expect(created.json()).toMatchObject({
      description: 'Sync fails after 30s',
      theme: 'technical',
    });

    const reply = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${ticketId}/replies`,
      headers: authHeaders(),
      payload: { body: 'Investigando logs do conector.' },
    });
    expect(reply.statusCode).toBe(201);
    expect(reply.json()).toMatchObject({
      body: 'Investigando logs do conector.',
      author_id: 7,
    });

    const detail = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${ticketId}`,
      headers: authHeaders(),
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().messages).toHaveLength(1);
    expect(detail.json().ticket.theme).toBe('technical');
  });

  it('sla breach emits domain event and metric (RN-TI-001)', async () => {
    app = await makeApp();

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-correlation-id': 'corr-sla-1' }),
      payload: { subject: 'Outage' },
    });
    const ticketId = created.json().id as string;

    let emitted: unknown;
    // DomainEvents is private; observe via metrics + status after breach
    const breached = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${ticketId}/sla-breach`,
      headers: authHeaders({ 'x-correlation-id': 'corr-sla-1' }),
    });

    expect(breached.statusCode).toBe(200);
    expect(breached.json()).toMatchObject({ status: 'sla_breached' });
    expect(breached.json().sla_breached_at).toBeTruthy();
    expect(breached.headers['x-correlation-id']).toBe('corr-sla-1');

    const metrics = await app.inject({ method: 'GET', url: '/metrics' });
    expect(metrics.json().ticket_sla_breached_total).toBe(1);
    expect(metrics.json().ticket_created_total).toBe(1);
    void emitted;
  });

  it('rejects closed ticket breach', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Will close' },
    });
    const id = created.json().id as string;

    await app.tickets.updateStatus(id, 'closed', null);

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/sla-breach`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('TICKET_CLOSED');
  });

  it('PATCH updates ticket status to closed and reopen', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Status flow' },
    });
    const id = created.json().id as string;

    const closed = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
      payload: { status: 'closed' },
    });
    expect(closed.statusCode).toBe(200);
    expect(closed.json()).toMatchObject({ status: 'closed' });

    const reopened = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
      payload: { status: 'open' },
    });
    expect(reopened.statusCode).toBe(200);
    expect(reopened.json()).toMatchObject({ status: 'open', sla_breached_at: null });
  });

  it('PATCH updates priority and assignee_user_id', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: {
        subject: 'Priority flow',
        priority: 'high',
        assignee_user_id: 42,
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      priority: 'high',
      assignee_user_id: 42,
    });
    const id = created.json().id as string;

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
      payload: { priority: 'urgent', assignee_user_id: null },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({
      priority: 'urgent',
      assignee_user_id: null,
    });
  });

  it('SLA breach notifies Core broadcast bridge', async () => {
    const notified: unknown[] = [];
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
    };
    app = await buildApp({
      config,
      logger,
      databasePath: ':memory:',
      databaseUrl: null,
      notifyCore: async (payload) => {
        notified.push(payload);
      },
    });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'SLA notify' },
    });
    const id = created.json().id as string;

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/sla-breach`,
      headers: authHeaders({ 'x-correlation-id': 'corr-sla-1' }),
    });
    expect(res.statusCode).toBe(200);

    await new Promise((r) => setTimeout(r, 20));
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      event: 'ticket.sla_breached',
      ticket_id: id,
      correlation_id: 'corr-sla-1',
    });
  });

  it('ticket creation notifies Core so the team room gets it (RN: notify by area)', async () => {
    const notified: unknown[] = [];
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
    };
    app = await buildApp({
      config,
      logger,
      databasePath: ':memory:',
      databaseUrl: null,
      notifyCoreTicketOpened: async (payload) => {
        notified.push(payload);
      },
    });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-correlation-id': 'corr-open-1' }),
      payload: { subject: 'Notify support team', team: 'support', area: 'n1' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    await new Promise((r) => setTimeout(r, 20));
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      event: 'ticket.opened',
      ticket_id: id,
      subject: 'Notify support team',
      team: 'support',
      area: 'n1',
      correlation_id: 'corr-open-1',
    });
  });

  it('ticket creation without a team still notifies Core (ops-only room)', async () => {
    const notified: unknown[] = [];
    const config = {
      ...loadConfig({
        NEXUS_AUTH_MODE: 'dev',
        SERVICE_NAME: 'ticket-intelligence',
        DATABASE_URL: '',
      }),
      databasePath: ':memory:',
      databaseUrl: null,
      authMode: 'dev' as const,
    };
    app = await buildApp({
      config,
      logger,
      databasePath: ':memory:',
      databaseUrl: null,
      notifyCoreTicketOpened: async (payload) => {
        notified.push(payload);
      },
    });

    await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'No team set' },
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({ event: 'ticket.opened', team: null });
  });

  it('requires auth on ticket routes', async () => {
    app = await makeApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/tickets' });
    expect(res.statusCode).toBe(401);
  });

  it('IDOR: ticket de outro tenant → 404', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'tenant-a-only' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const other = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders({ 'x-tenant-id': '01TENANTOTHER00000000000000' }),
    });
    expect(other.statusCode).toBe(404);
  });

  it('agent reply stamps first_response_at (RN-TI-003)', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-user-id': '7' }),
      payload: { subject: 'Need help' },
    });
    const id = created.json().id as string;

    const creatorReply = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/replies`,
      headers: authHeaders({ 'x-user-id': '7' }),
      payload: { body: 'Mais detalhes do cliente.' },
    });
    expect(creatorReply.statusCode).toBe(201);

    const afterCreator = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
    });
    expect(afterCreator.json().ticket.first_response_at).toBeNull();

    const agentReply = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/replies`,
      headers: authHeaders({ 'x-user-id': '9' }),
      payload: { body: 'Olá, já estou verificando.' },
    });
    expect(agentReply.statusCode).toBe(201);

    const afterAgent = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
    });
    expect(afterAgent.json().ticket.first_response_at).toBeTruthy();
    expect(afterAgent.json().ticket.sla_phase).toBe('met');
  });

  it('overdue without first response auto-breaches on list (RN-TI-003)', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Late SLA' },
    });
    const id = created.json().id as string;
    const past = new Date(Date.now() - 60_000).toISOString();
    await app.tickets.updateFields(id, { slaDueAt: past });

    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-correlation-id': 'corr-auto-sla' }),
    });
    expect(listed.statusCode).toBe(200);
    const row = listed.json().data.find((t: { id: string }) => t.id === id);
    expect(row).toMatchObject({ status: 'sla_breached' });
    expect(row.sla_breached_at).toBeTruthy();

    const metrics = await app.inject({ method: 'GET', url: '/metrics' });
    expect(metrics.json().ticket_sla_breached_total).toBeGreaterThanOrEqual(1);
  });

  it('dashboard returns SLA counts (RN-TI-004)', async () => {
    app = await makeApp();
    await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Open A' },
    });
    const late = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Open late' },
    });
    await app.tickets.updateFields(late.json().id as string, {
      slaDueAt: new Date(Date.now() - 120_000).toISOString(),
    });

    const dash = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets/dashboard',
      headers: authHeaders(),
    });
    expect(dash.statusCode).toBe(200);
    expect(dash.json()).toMatchObject({
      open: expect.any(Number),
      awaiting_first_response: expect.any(Number),
      at_risk: expect.any(Number),
      breached: expect.any(Number),
      gmud: expect.any(Number),
      closed: expect.any(Number),
    });
    expect(dash.json().breached).toBeGreaterThanOrEqual(1);
    expect(dash.json().open + dash.json().breached).toBeGreaterThanOrEqual(2);
  });

  it('PATCH moves ticket to gmud (legacy back-compat; dashboard uses GMUD entity)', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Change window' },
    });
    const id = created.json().id as string;

    const gmud = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
      payload: { status: 'gmud' },
    });
    expect(gmud.statusCode).toBe(200);
    expect(gmud.json()).toMatchObject({ status: 'gmud' });

    const dash = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets/dashboard',
      headers: authHeaders(),
    });
    // ADR-NX-043: dash.gmud counts active GMUD entities, not ticket.status=gmud
    expect(dash.json().gmud).toBe(0);
  });

  it('create and patch team/area (RN-TI-006)', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: {
        subject: 'Billing dispute',
        team: 'support',
        area: 'n1',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ team: 'support', area: 'n1' });
    const id = created.json().id as string;

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
      payload: { team: 'ops', area: 'n2' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({ team: 'ops', area: 'n2' });
  });

  it('member CAN create and reply, but CANNOT patch/breach a ticket (RBAC, security review)', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-tenant-role': 'member' }),
      payload: { subject: 'Opened by a plain member' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const reply = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/replies`,
      headers: authHeaders({ 'x-tenant-role': 'member' }),
      payload: { body: 'Reply from the reporter.' },
    });
    expect(reply.statusCode).toBe(201);

    const patch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders({ 'x-tenant-role': 'member' }),
      payload: { priority: 'urgent', assignee_user_id: 999 },
    });
    expect(patch.statusCode).toBe(403);
    expect(patch.json().error).toBe('FORBIDDEN');

    const breach = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${id}/sla-breach`,
      headers: authHeaders({ 'x-tenant-role': 'member' }),
    });
    expect(breach.statusCode).toBe(403);
    expect(breach.json().error).toBe('FORBIDDEN');

    // Confirms the block actually did nothing — ticket state is unchanged.
    const after = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${id}`,
      headers: authHeaders(),
    });
    expect(after.json().ticket).toMatchObject({
      priority: 'normal',
      assignee_user_id: null,
      status: 'open',
    });
  });

  it('owner and admin (not just agent) can patch tickets', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Role matrix' },
    });
    const id = created.json().id as string;

    for (const role of ['owner', 'admin']) {
      const patch = await app.inject({
        method: 'PATCH',
        url: `/api/v1/tickets/${id}`,
        headers: authHeaders({ 'x-tenant-role': role }),
        payload: { priority: 'high' },
      });
      expect(patch.statusCode).toBe(200);
    }
  });

  it('internal erasure redacts subject free-text (ADR-NX-033)', async () => {
    app = await buildApp({
      config: {
        ...loadConfig({
          NEXUS_AUTH_MODE: 'dev',
          SERVICE_NAME: 'ticket-intelligence',
          DATABASE_URL: '',
          NEXUS_INTERNAL_TOKEN: 'erase-tok',
        }),
        databasePath: ':memory:',
        databaseUrl: null,
        authMode: 'dev',
        internalToken: 'erase-tok',
      },
      logger,
      databasePath: ':memory:',
      databaseUrl: null,
    });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: {
        subject: 'My personal phone 11999999999',
        description: 'SSN-like detail',
        assignee_user_id: 7,
      },
    });
    expect(created.statusCode).toBe(201);
    const ticketId = created.json().id as string;

    const replyMsg = await app.inject({
      method: 'POST',
      url: `/api/v1/tickets/${ticketId}/replies`,
      headers: authHeaders(),
      payload: { body: 'please call my personal number' },
    });
    expect(replyMsg.statusCode).toBe(201);

    const erased = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'erase-tok' },
      payload: { user_id: '7' },
    });
    expect(erased.statusCode).toBe(200);
    expect(erased.json()).toMatchObject({
      erased: true,
      service: 'ticket-intelligence',
      messages_redacted: 1,
      tickets_redacted: 1,
      assignees_cleared: 1,
    });

    const got = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${ticketId}`,
      headers: authHeaders({ 'x-user-id': '99' }),
    });
    expect(got.statusCode).toBe(200);
    expect(got.json().ticket.subject).toBe('[erased]');
    expect(got.json().ticket.description).toBe('');
    expect(got.json().ticket.assignee_user_id).toBeNull();
    expect(got.json().messages[0].body).toBe('[erased]');
  });
});
