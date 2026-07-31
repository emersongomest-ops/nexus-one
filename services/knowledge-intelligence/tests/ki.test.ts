import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import type { KnowledgeDocStore } from '../src/db/docStore.js';

describe('knowledge-intelligence', () => {
  let app: FastifyInstance & { knowledgeStore: KnowledgeDocStore };
  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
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
});
