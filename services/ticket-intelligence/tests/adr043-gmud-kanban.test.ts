import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/observability/logger.js';
import { ENTITY_NUMBER_RE, formatEntityNumber } from '../src/db/sequence.js';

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

function authHeaders(extra: Record<string, string> = {}) {
  return {
    authorization: 'Bearer test-token',
    'x-tenant-id': '01TENANT000000000000000000',
    'x-user-id': '7',
    'x-tenant-role': 'agent',
    ...extra,
  };
}

describe('ADR-NX-043 sequence + boards + gmud', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('formats entity numbers as PREFIX-YYYY-NNNN', () => {
    expect(formatEntityNumber('TK', 2026, 1)).toBe('TK-2026-0001');
    expect(formatEntityNumber('KB', 2026, 42)).toBe('KB-2026-0042');
    expect(formatEntityNumber('GM', 2026, 10000)).toBe('GM-2026-10000');
    expect(ENTITY_NUMBER_RE.test('TK-2026-0001')).toBe(true);
    expect(ENTITY_NUMBER_RE.test('#ABCD1234')).toBe(false);
  });

  it('assigns sequential TK numbers per tenant+year on ticket create', async () => {
    app = await makeApp();
    const a = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'First' },
    });
    const b = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'Second' },
    });
    expect(a.statusCode).toBe(201);
    expect(b.statusCode).toBe(201);
    expect(a.json().number).toMatch(/^TK-\d{4}-0001$/);
    expect(b.json().number).toMatch(/^TK-\d{4}-0002$/);

    const other = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders({ 'x-tenant-id': '01TENANTOTHER000000000000000' }),
      payload: { subject: 'Other tenant' },
    });
    expect(other.statusCode).toBe(201);
    expect(other.json().number).toMatch(/^TK-\d{4}-0001$/);
  });

  it('moves kanban card between columns (work board, not ticket status)', async () => {
    app = await makeApp();
    const boardRes = await app.inject({
      method: 'POST',
      url: '/api/v1/boards',
      headers: authHeaders(),
      payload: { name: 'Ops' },
    });
    expect(boardRes.statusCode).toBe(201);
    const boardId = boardRes.json().board.id as string;
    const columns = boardRes.json().columns as Array<{ id: string; name: string }>;
    expect(columns.length).toBeGreaterThanOrEqual(2);
    const todo = columns[0]!;
    const doing = columns[1]!;

    const cardRes = await app.inject({
      method: 'POST',
      url: `/api/v1/boards/${boardId}/cards`,
      headers: authHeaders(),
      payload: {
        column_id: todo.id,
        title: 'Ship GMUD schema',
        assignee_user_id: 42,
        due_at: '2026-08-10T18:00:00.000Z',
        priority: 'high',
      },
    });
    expect(cardRes.statusCode).toBe(201);
    expect(cardRes.json().number).toMatch(/^KB-\d{4}-\d{4,}$/);
    expect(cardRes.json().column_id).toBe(todo.id);
    expect(cardRes.json()).toMatchObject({
      assignee_user_id: 42,
      due_at: '2026-08-10T18:00:00.000Z',
      priority: 'high',
    });
    const cardId = cardRes.json().id as string;

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/boards/${boardId}/cards/${cardId}`,
      headers: authHeaders(),
      payload: { priority: 'urgent', assignee_user_id: null },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({
      priority: 'urgent',
      assignee_user_id: null,
      due_at: '2026-08-10T18:00:00.000Z',
    });

    const moved = await app.inject({
      method: 'POST',
      url: `/api/v1/boards/${boardId}/cards/${cardId}/move`,
      headers: authHeaders(),
      payload: { column_id: doing.id, position: 0 },
    });
    expect(moved.statusCode).toBe(200);
    expect(moved.json()).toMatchObject({
      id: cardId,
      column_id: doing.id,
      position: 0,
    });

    // IDOR: other tenant cannot see board
    const leak = await app.inject({
      method: 'GET',
      url: `/api/v1/boards/${boardId}`,
      headers: authHeaders({ 'x-tenant-id': '01TENANTOTHER000000000000000' }),
    });
    expect(leak.statusCode).toBe(404);
  });

  it('rejects GMUD advance without full approvals; cancel works anytime', async () => {
    app = await makeApp();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/gmuds',
      headers: authHeaders(),
      payload: {
        requesting_area: 'Infra',
        description: 'Upgrade Redis',
        approver_user_ids: [7, 8],
        planning: { risk_level: 'medium', rollback_plan: 'revert chart' },
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().number).toMatch(/^GM-\d{4}-\d{4,}$/);
    expect(created.json().stage).toBe('aguardando_aprovacao');
    const gmudId = created.json().id as string;

    const advanceTooSoon = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/advance`,
      headers: authHeaders(),
    });
    expect(advanceTooSoon.statusCode).toBe(422);
    expect(advanceTooSoon.json().error).toBe('GMUD_APPROVALS_PENDING');

    const partial = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/approve`,
      headers: authHeaders({ 'x-user-id': '7' }),
    });
    expect(partial.statusCode).toBe(200);
    expect(partial.json().stage).toBe('aguardando_aprovacao');

    const stillBlocked = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/advance`,
      headers: authHeaders(),
    });
    expect(stillBlocked.statusCode).toBe(422);

    const full = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/approve`,
      headers: authHeaders({ 'x-user-id': '8' }),
    });
    expect(full.statusCode).toBe(200);
    expect(full.json().stage).toBe('aprovado');

    const advanced = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/advance`,
      headers: authHeaders(),
    });
    expect(advanced.statusCode).toBe(200);
    expect(advanced.json().stage).toBe('analise');

    const cancel = await app.inject({
      method: 'POST',
      url: `/api/v1/gmuds/${gmudId}/cancel`,
      headers: authHeaders(),
    });
    expect(cancel.statusCode).toBe(200);
    expect(cancel.json().stage).toBe('cancelada');
    expect(cancel.json().cancelled_at).toBeTruthy();
  });

  it('requires at least one approver on GMUD create', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/gmuds',
      headers: authHeaders(),
      payload: {
        requesting_area: 'Ops',
        description: 'x',
        approver_user_ids: [],
      },
    });
    expect(res.statusCode).toBe(422);
  });

  it('dashboard gmud count uses active GMUD entities not ticket.status', async () => {
    app = await makeApp();
    await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'legacy' },
    });
    const ticket = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: authHeaders(),
      payload: { subject: 'to-gmud-status' },
    });
    const ticketId = ticket.json().id as string;
    await app.inject({
      method: 'PATCH',
      url: `/api/v1/tickets/${ticketId}`,
      headers: authHeaders(),
      payload: { status: 'gmud' },
    });

    const before = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets/dashboard',
      headers: authHeaders(),
    });
    expect(before.statusCode).toBe(200);
    expect(before.json().gmud).toBe(0);

    await app.inject({
      method: 'POST',
      url: '/api/v1/gmuds',
      headers: authHeaders(),
      payload: {
        requesting_area: 'Ops',
        approver_user_ids: [7],
      },
    });

    const after = await app.inject({
      method: 'GET',
      url: '/api/v1/tickets/dashboard',
      headers: authHeaders(),
    });
    expect(after.statusCode).toBe(200);
    expect(after.json().gmud).toBe(1);
  });
});
