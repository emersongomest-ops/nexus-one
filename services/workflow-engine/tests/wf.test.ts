import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import { __clearExecutionsForTests } from '../src/routes.js';

describe('workflow-engine', () => {
  let app: FastifyInstance;
  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
  };

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    __clearExecutionsForTests();
    app = await buildApp({
      PORT: '8006',
      SERVICE_NAME: 'workflow-engine',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
      DATABASE_PATH: ':memory:',
    });
    await app.ready();
    __clearExecutionsForTests();
  });

  afterAll(async () => {
    await app.close();
  });

  it('fail: rules/executions without Bearer → 401', async () => {
    const rules = await app.inject({ method: 'GET', url: '/api/v1/workflows/rules' });
    expect(rules.statusCode).toBe(401);
    const exec = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      payload: { rule_id: 'escalate_open_ticket' },
    });
    expect(exec.statusCode).toBe(401);
  });

  it('health exposes X-Service', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-service']).toBe('workflow-engine');
  });

  it('IDOR: execution de outro tenant → 404', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      headers: auth,
      payload: { rule_id: 'escalate_open_ticket', input: { ticket_id: 't-idor' } },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();
    const other = await app.inject({
      method: 'GET',
      url: `/api/v1/workflows/executions/${id}`,
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-other',
        'x-user-id': '2',
      },
    });
    expect(other.statusCode).toBe(404);
  });

  it('lists rules', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows/rules', headers: auth });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.length).toBeGreaterThan(0);
  });

  it('runs and fetches execution', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      headers: auth,
      payload: { rule_id: 'escalate_open_ticket', input: { ticket_id: 't-1' } },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();
    const got = await app.inject({
      method: 'GET',
      url: `/api/v1/workflows/executions/${id}`,
      headers: auth,
    });
    expect(got.statusCode).toBe(200);
    expect(got.json().status).toBe('completed');
  });

  it('creates custom rule via no-code payload', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/rules',
      headers: auth,
      payload: {
        name: 'Premium open',
        when_all: [
          { field: 'customer.tier', op: 'eq', value: 'premium' },
          { field: 'ticket.status', op: 'eq', value: 'open' },
        ],
        then_actions: [
          { type: 'escalate_supervisor' },
          { type: 'notify_ops' },
        ],
      },
    });
    expect(created.statusCode).toBe(201);
    const rule = created.json();
    expect(rule.when_all).toHaveLength(2);
    expect(rule.then).toContain('escalate_supervisor');

    const run = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      headers: auth,
      payload: { rule_id: rule.id, input: { ticket_id: 't-premium' } },
    });
    expect(run.statusCode).toBe(201);

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/workflows/rules/${rule.id}`,
      headers: auth,
    });
    expect(deleted.statusCode).toBe(204);
  });

  it('rejects unknown field in when_all', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/rules',
      headers: auth,
      payload: {
        name: 'bad',
        when_all: [{ field: 'hack.drop', op: 'eq', value: '1' }],
        then_actions: [{ type: 'audit' }],
      },
    });
    expect(res.statusCode).toBe(422);
  });
});
