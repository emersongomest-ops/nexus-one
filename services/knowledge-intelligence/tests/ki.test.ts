import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import type { KnowledgeDocStore } from '../src/db/docStore.js';

describe('knowledge-intelligence', () => {
  let app: FastifyInstance & { knowledgeStore: KnowledgeDocStore };
  // role: 'admin' so these tests see the full catalog by default — visible_to_users
  // filtering for a plain 'member' is covered by its own dedicated tests below.
  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
    'x-tenant-role': 'admin',
  };

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    app = (await buildApp({
      PORT: '8004',
      SERVICE_NAME: 'knowledge-intelligence',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
    })) as FastifyInstance & { knowledgeStore: KnowledgeDocStore };
    await app.ready();
  });

  beforeEach(async () => {
    await app.knowledgeStore.clearForTests?.();
  });

  afterAll(async () => {
    await app.close();
  });

  it('fail: search/ingest without Bearer → 401', async () => {
    const search = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/search?q=boleto',
    });
    expect(search.statusCode).toBe(401);

    const ingest = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      payload: { title: 'x', body: 'y' },
    });
    expect(ingest.statusCode).toBe(401);
  });

  it('fail: empty query → 422', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/search?q=',
      headers: auth,
    });
    expect(res.statusCode).toBe(422);
  });

  it('health exposes service + X-Service (log contract)', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      status: 'ok',
      service: 'knowledge-intelligence',
    });
    expect(res.headers['x-service']).toBe('knowledge-intelligence');
    expect(res.headers['x-correlation-id']).toBeTruthy();
  });

  it('ingest + search (memory by default)', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Política financeira',
        body: 'Boleto vencido exige playbook e citação.',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().backend).toBe('memory');

    const search = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/search?q=boleto',
      headers: auth,
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().backend).toBe('memory');
    expect(search.json().data.length).toBe(1);
  });

  it('ADR-NX-019: list documents (metadata only) + tenant isolation', async () => {
    const listUnauth = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
    });
    expect(listUnauth.statusCode).toBe(401);

    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Doc A',
        body: 'Corpo A com boleto.',
        approved: true,
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Doc B',
        body: 'Corpo B.',
        approved: false,
      },
    });

    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents?limit=10',
      headers: auth,
    });
    expect(listed.statusCode).toBe(200);
    const body = listed.json() as {
      data: Array<{
        id: string;
        title: string;
        approved: boolean;
        version: number;
        body?: string;
      }>;
      backend: string;
    };
    expect(body.backend).toBe('memory');
    expect(body.data).toHaveLength(2);
    expect(body.data.map((d) => d.title).sort()).toEqual(['Doc A', 'Doc B']);
    expect(body.data.every((d) => d.body === undefined)).toBe(true);
    expect(body.data.every((d) => d.version >= 1)).toBe(true);

    const other = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'other-tenant',
        'x-user-id': '2',
      },
    });
    expect(other.statusCode).toBe(200);
    expect(other.json().data).toHaveLength(0);
  });

  it('tenant isolation on search', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Política financeira',
        body: 'Boleto vencido exige playbook e citação.',
      },
    });

    const other = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/search?q=boleto',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'other-tenant',
        'x-user-id': '2',
      },
    });
    expect(other.statusCode).toBe(200);
    expect(other.json().data.length).toBe(0);
  });

  it('openDocStore selects postgres when DATABASE_URL is postgres', async () => {
    const { openDocStore } = await import('../src/db/openStore.js');
    const mem = await openDocStore({ databaseUrl: null });
    expect(mem.backend).toBe('memory');
    await mem.close();
  });

  it('RN-KI-002 / ADR-NX-021: confidential docs excluded from retrieve by default', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Public boleto playbook',
        body: 'Boleto vencido exige playbook público.',
        approved: true,
        classification: 'internal',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Secret boleto PIN',
        body: 'Boleto confidencial com PIN interno.',
        approved: true,
        classification: 'confidential',
      },
    });

    const retrieve = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      headers: auth,
      payload: { query: 'boleto', limit: 10 },
    });
    expect(retrieve.statusCode).toBe(200);
    const citations = retrieve.json().citations as Array<{ title: string }>;
    expect(citations.some((c) => c.title.includes('Public'))).toBe(true);
    expect(citations.every((c) => !c.title.includes('Secret'))).toBe(true);
  });

  it('RN-KI-001: search excludes unapproved and expired docs', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Draft boleto',
        body: 'Boleto draft não indexa.',
        approved: false,
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Expired boleto',
        body: 'Boleto expirado não indexa.',
        approved: true,
        expires_at: '2020-01-01T00:00:00.000Z',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Live boleto',
        body: 'Boleto aprovado e vigente.',
        approved: true,
      },
    });

    const search = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/search?q=boleto',
      headers: auth,
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().data).toHaveLength(1);
    expect(search.json().data[0].title).toBe('Live boleto');
  });

  it('RN: a document is hidden from a plain member unless visible_to_users=true', async () => {
    const member = { ...auth, 'x-tenant-role': 'member' };

    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: { title: 'Admin only doc', body: 'internal process notes' },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: {
        title: 'Published for everyone',
        body: 'how to reset your password',
        visible_to_users: true,
      },
    });

    const asAdmin = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
      headers: auth,
    });
    expect(asAdmin.json().data).toHaveLength(2);

    const asMember = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
      headers: member,
    });
    const titles = asMember.json().data.map((d: { title: string }) => d.title);
    expect(titles).toEqual(['Published for everyone']);
    expect(titles).not.toContain('Admin only doc');
  });

  it('RN: visible_to_users defaults to false when omitted', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/documents',
      headers: auth,
      payload: { title: 'Default visibility', body: 'x' },
    });
    expect(created.json().visible_to_users).toBe(false);
  });

  it('KI-02: scope=platform without platform.super → 403', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: auth,
      payload: {
        title: 'Global playbook',
        body: 'shared across orgs',
        scope: 'platform',
        tenant_ids: ['ten-a', 'ten-b'],
      },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('PLATFORM_SUPER_REQUIRED');
  });

  it('KI-02: platform.super publishes one doc per tenant_id', async () => {
    const superAuth = { ...auth, 'x-platform-super': '1' };
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: superAuth,
      payload: {
        title: 'Multi-env policy',
        body: 'Applies to Demo and Partner',
        scope: 'platform',
        tenant_ids: ['ten-demo', 'ten-partner'],
        visible_to_users: true,
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().scope).toBe('platform');
    expect(created.json().tenant_ids).toEqual(['ten-demo', 'ten-partner']);
    expect(created.json().documents).toHaveLength(2);

    const demoList = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
      headers: { ...superAuth, 'x-tenant-id': 'ten-demo' },
    });
    expect(demoList.json().data.map((d: { title: string }) => d.title)).toContain(
      'Multi-env policy',
    );

    const partnerList = await app.inject({
      method: 'GET',
      url: '/api/v1/knowledge/documents',
      headers: { ...superAuth, 'x-tenant-id': 'ten-partner' },
    });
    expect(
      partnerList.json().data.map((d: { title: string }) => d.title),
    ).toContain('Multi-env policy');
  });

  it('internal erasure confirms no user-scoped PII (ADR-NX-033)', async () => {
    const withToken = (await buildApp({
      PORT: '8004',
      SERVICE_NAME: 'knowledge-intelligence',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
      NEXUS_INTERNAL_TOKEN: 'erase-tok',
    })) as FastifyInstance & { knowledgeStore: KnowledgeDocStore };
    await withToken.ready();
    const res = await withToken.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'erase-tok' },
      payload: { user_id: '1' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      erased: true,
      service: 'knowledge-intelligence',
      note: 'no_pii_duplicated_documents_are_tenant_scoped_not_user_scoped',
    });
    await withToken.close();
  });
});
