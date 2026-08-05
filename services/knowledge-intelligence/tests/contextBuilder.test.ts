import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import type { KnowledgeDocStore } from '../src/db/docStore.js';
import { buildContextPack } from '../src/agent/contextBuilder.js';
import type { Citation } from '../src/agent/hybridRetrieve.js';

describe('context builder (ADR-NX-009)', () => {
  it('empty citations → honest empty pack', () => {
    const pack = buildContextPack('boleto', []);
    expect(pack.empty).toBe(true);
    expect(pack.citation_count).toBe(0);
    expect(pack.text.toLowerCase()).toMatch(/no approved|do not invent/);
  });

  it('packs numbered citations with knowledge:// URIs under budget', () => {
    const citations: Citation[] = [
      {
        chunk_id: 'c1',
        doc_id: 'd1',
        title: 'Playbook',
        version: 1,
        excerpt: 'Boleto vencido exige playbook.',
        score: 0.9,
        lexical_score: 0.9,
        semantic_stub_score: 0.8,
      },
      {
        chunk_id: 'c2',
        doc_id: 'd1',
        title: 'Playbook',
        version: 1,
        excerpt: 'Multa diária após vencimento.',
        score: 0.7,
        lexical_score: 0.6,
        semantic_stub_score: 0.5,
      },
    ];
    const pack = buildContextPack('boleto multa', citations, { maxChars: 3500 });
    expect(pack.empty).toBe(false);
    expect(pack.citation_count).toBe(2);
    expect(pack.text).toContain('knowledge://d1#c1');
    expect(pack.text).toContain('[1]');
    expect(pack.text).toContain('[2]');
    expect(pack.truncated).toBe(false);
  });

  it('truncates when maxChars tight', () => {
    const citations: Citation[] = Array.from({ length: 5 }, (_, i) => ({
      chunk_id: `c${i}`,
      doc_id: 'd',
      title: 'Doc',
      version: 1,
      excerpt: 'x'.repeat(200),
      score: 1 - i * 0.1,
      lexical_score: 1,
      semantic_stub_score: 1,
    }));
    const pack = buildContextPack('q', citations, { maxChars: 400 });
    expect(pack.truncated).toBe(true);
    expect(pack.text.length).toBeLessThanOrEqual(420);
  });
});

describe('POST /api/v1/knowledge/context', () => {
  let app: FastifyInstance & { knowledgeStore: KnowledgeDocStore };
  // R6 — see retrieve.test.ts: publishing requires a staff role; omitting it defaulted to
  // 'member' and only passed while the publish endpoint had no authorization at all.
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

  it('fail: context without auth → 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/context',
      payload: { query: 'boleto' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('publish + context returns pack with citations', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: auth,
      payload: {
        title: 'Playbook boleto',
        body: 'Boleto vencido exige playbook e citação.\n\nMulta diária após o vencimento.',
        approved: true,
      },
    });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/context',
      headers: auth,
      payload: { query: 'boleto multa', limit: 5 },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.context_pack.empty).toBe(false);
    expect(body.context_pack.text).toMatch(/knowledge:\/\//);
    expect(body.citations.length).toBeGreaterThan(0);
    expect(body.mode).toBe('hybrid_embed_graph_stub');
  });
});
