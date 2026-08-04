import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

async function makeApp(): Promise<FastifyInstance> {
  return buildApp({
    NEXUS_AUTH_MODE: 'dev',
    SERVICE_NAME: 'customer-experience',
    DATABASE_PATH: ':memory:',
  });
}

function authHeaders(extra: Record<string, string> = {}) {
  return {
    authorization: 'Bearer test-token',
    'x-tenant-id': '01TENANTDEMO00000000000000',
    'x-user-id': '7',
    'x-tenant-role': 'admin',
    ...extra,
  };
}

describe('customer-experience accounts CRM', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('creates lists updates and deletes accounts with server health', async () => {
    app = await makeApp();

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
      payload: {
        name: 'Aurora Retail',
        segment: 'enterprise',
        channel: 'direct',
        mrr_minor: 4_280_000,
        owner: 'Ana R.',
        touches: 14,
        primary_contact_email: 'ana@aurora.example',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      name: 'Aurora Retail',
      health: 'healthy',
      tenant_id: '01TENANTDEMO00000000000000',
    });
    const id = created.json().id as string;

    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().data).toHaveLength(1);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/cx/accounts/${id}`,
      headers: authHeaders(),
      payload: { touches: 1, mrr_minor: 100_000 },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().health).toBe('risk');

    const otherTenant = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/accounts',
      headers: authHeaders({ 'x-tenant-id': '01TENANTPARTNER0000000000' }),
    });
    expect(otherTenant.json().data).toHaveLength(0);

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/cx/accounts/${id}`,
      headers: authHeaders(),
    });
    expect(deleted.statusCode).toBe(204);
  });

  it('rejects invalid payload', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
      payload: { name: 'x' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('ADR-NX-020: rejects float mrr_minor on write border', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
      payload: {
        name: 'Float Bad',
        segment: 'smb',
        channel: 'direct',
        mrr_minor: 1000.5,
        owner: 'X',
        touches: 1,
      },
    });
    expect(res.statusCode).toBe(422);
  });

  it('internal erasure scrubs matching contact email (ADR-NX-033)', async () => {
    app = await buildApp({
      NEXUS_AUTH_MODE: 'dev',
      SERVICE_NAME: 'customer-experience',
      DATABASE_PATH: ':memory:',
      NEXUS_INTERNAL_TOKEN: 'erase-tok',
    });

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
      payload: {
        name: 'Acme',
        segment: 'smb',
        channel: 'direct',
        mrr_minor: 1000,
        owner: 'Ada Lovelace',
        touches: 2,
        primary_contact_email: 'ada@example.com',
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const erased = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'erase-tok' },
      payload: {
        user_id: '42',
        email: 'ada@example.com',
        name: 'Ada Lovelace',
      },
    });
    expect(erased.statusCode).toBe(200);
    expect(erased.json()).toMatchObject({
      contacts_cleared: 1,
      owners_redacted: 1,
    });

    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/accounts',
      headers: authHeaders(),
    });
    expect(listed.statusCode).toBe(200);
    const row = listed.json().data.find((a: { id: string }) => a.id === id);
    expect(row.primary_contact_email).toBeNull();
    expect(row.owner).toBe('[erased]');
  });
});
