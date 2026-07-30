import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import { __clearDocsForTests } from '../src/routes.js';

describe('knowledge-intelligence', () => {
  let app: FastifyInstance;
  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
  };

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    __clearDocsForTests();
    app = await buildApp({
      PORT: '8004',
      SERVICE_NAME: 'knowledge-intelligence',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('ingest + search (memory, no Neo4j)', async () => {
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
    expect(search.json().data.length).toBe(1);
  });

  it('tenant isolation on search', async () => {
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
});
