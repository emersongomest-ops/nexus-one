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
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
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

  it('unknown rule → 404', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/workflows/executions',
      headers: auth,
      payload: { rule_id: 'nope' },
    });
    expect(res.statusCode).toBe(404);
  });
});
