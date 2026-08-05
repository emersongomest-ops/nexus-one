import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import type { KnowledgeDocStore } from '../src/db/docStore.js';
import { chunkText } from '../src/agent/chunking.js';

describe('knowledge agent retrieve (ADR-NX-009)', () => {
  let app: FastifyInstance & { knowledgeStore: KnowledgeDocStore };
  // R6 — publishing is a staff action (owner/admin/agent + knowledge.manage). This suite used
  // to omit the role, which `resolveDev` defaults to 'member': it only ever passed because the
  // publish endpoint had NO authorization at all. Same convention as ki.test.ts.
  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-demo',
    'x-user-id': '1',
    'x-tenant-role': 'agent',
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

  it('chunking: long body yields multiple chunks O(n)', () => {
    const body = Array.from({ length: 12 }, (_, i) => `Parágrafo ${i} sobre boleto e multa.`).join(
      '\n\n',
    );
    const chunks = chunkText(body, { maxChars: 80 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.text.length > 0)).toBe(true);
  });

  it('fail: retrieve without Bearer → 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      payload: { query: 'boleto' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('fail: retrieve empty query → 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      headers: auth,
      payload: { query: '  ' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('publish versions doc and retrieve returns ranked citations', async () => {
    const published = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: auth,
      payload: {
        title: 'Playbook boleto',
        body: [
          'Boleto vencido exige playbook e citação.',
          '',
          'Multa diária após o vencimento conforme contrato.',
          '',
          'Cliente deve anexar comprovante no ticket.',
        ].join('\n'),
        approved: true,
      },
    });
    expect(published.statusCode).toBe(201);
    expect(published.json().version).toBe(1);
    expect(published.json().chunk_count).toBeGreaterThan(0);

    const retrieved = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      headers: auth,
      payload: { query: 'boleto multa', limit: 5 },
    });
    expect(retrieved.statusCode).toBe(200);
    const body = retrieved.json();
    expect(body.mode).toBe('hybrid_embed_graph_stub');
    expect(Array.isArray(body.citations)).toBe(true);
    expect(body.citations.length).toBeGreaterThan(0);
    const top = body.citations[0];
    expect(top).toMatchObject({
      doc_id: published.json().id,
      title: 'Playbook boleto',
      version: 1,
    });
    expect(top.chunk_id).toBeTruthy();
    expect(typeof top.score).toBe('number');
    expect(typeof top.graph_score).toBe('number');
    expect(top.excerpt.toLowerCase()).toMatch(/boleto|multa/);
  });

  it('RN-KI-001: retrieve ignores unapproved', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: auth,
      payload: {
        title: 'Draft',
        body: 'Boleto secreto draft.',
        approved: false,
      },
    });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      headers: auth,
      payload: { query: 'boleto' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().citations).toHaveLength(0);
  });
});
