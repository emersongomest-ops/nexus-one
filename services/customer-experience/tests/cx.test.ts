import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';

describe('customer-experience', () => {
  let app: FastifyInstance;
  const authA = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
    'x-tenant-role': 'admin',
  };
  const authB = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-other',
    'x-user-id': '2',
    'x-tenant-role': 'admin',
  };
  const authMember = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '3',
    'x-tenant-role': 'member',
  };

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    app = await buildApp({
      PORT: '8002',
      SERVICE_NAME: 'customer-experience',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
      DATABASE_PATH: ':memory:',
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health exposes service + X-Service', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json().service).toBe('customer-experience');
    expect(res.headers['x-service']).toBe('customer-experience');
  });

  it('summary requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/cx/summary' });
    expect(res.statusCode).toBe(401);
  });

  it('fail: accounts without Bearer → 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/cx/accounts' });
    expect(res.statusCode).toBe(401);
  });

  it('fail: invalid account payload → 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authA,
      payload: { name: 'x' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('IDOR: account de outro tenant → 404', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authA,
      payload: {
        name: 'Acme Corp',
        segment: 'smb',
        channel: 'direct',
        mrr_minor: 1000,
        owner: 'demo',
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const other = await app.inject({
      method: 'PATCH',
      url: `/api/v1/cx/accounts/${id}`,
      headers: authB,
      payload: { name: 'Hijack' },
    });
    expect(other.statusCode).toBe(404);
  });

  it('summary with dev auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/summary',
      headers: authA,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().nps).toBeTypeOf('number');
  });

  it('RBAC: member cannot create an account (403)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authMember,
      payload: {
        name: 'Blocked Corp',
        segment: 'smb',
        channel: 'direct',
        mrr_minor: 1000,
        owner: 'demo',
      },
    });
    expect(res.statusCode).toBe(403);
  });

  it('RBAC: member cannot patch or delete an account (403)', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authA,
      payload: {
        name: 'Owner Corp',
        segment: 'smb',
        channel: 'direct',
        mrr_minor: 1000,
        owner: 'demo',
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const patch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/cx/accounts/${id}`,
      headers: authMember,
      payload: { name: 'Hijack attempt' },
    });
    expect(patch.statusCode).toBe(403);

    const del = await app.inject({
      method: 'DELETE',
      url: `/api/v1/cx/accounts/${id}`,
      headers: authMember,
    });
    expect(del.statusCode).toBe(403);
  });

  it('accounts list is paginated with meta', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/accounts?limit=1&offset=0',
      headers: authA,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeLessThanOrEqual(1);
    expect(body.meta.limit).toBe(1);
    expect(typeof body.meta.total).toBe('number');
  });
});
