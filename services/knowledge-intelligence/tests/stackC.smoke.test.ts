/**
 * Smoke ADR-NX-010: publish → close app → reopen → retrieve still ranks.
 * Skip unless KI_SMOKE=1 (requires docker compose --profile ki).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import type { KnowledgeDocStore } from '../src/db/docStore.js';

const run = process.env.KI_SMOKE === '1';

const envStrict = {
  PORT: '8004',
  SERVICE_NAME: 'knowledge-intelligence',
  NEXUS_AUTH_MODE: 'dev',
  LOG_LEVEL: 'silent',
  KI_STRICT_STACK: '1',
  NEO4J_URI: process.env.NEO4J_URI ?? 'bolt://localhost:7687',
  NEO4J_USER: process.env.NEO4J_USER ?? 'neo4j',
  NEO4J_PASSWORD: process.env.NEO4J_PASSWORD ?? 'changeme',
  DATABASE_URL:
    process.env.DATABASE_URL ?? 'postgres://ki:ki@localhost:5440/knowledge',
  KI_VECTOR_DIMS: process.env.KI_VECTOR_DIMS ?? '64',
};

const auth = {
  authorization: 'Bearer lab',
  'x-tenant-id': 'ten-smoke-c',
  'x-user-id': '1',
};

describe.skipIf(!run)('stack C smoke (KI_SMOKE=1)', () => {
  let timings: { publishMs: number; restartMs: number; retrieveMs: number };

  beforeAll(() => {
    __resetIntrospectGateForTests();
    timings = { publishMs: 0, restartMs: 0, retrieveMs: 0 };
  });

  afterAll(() => {
    // eslint-disable-next-line no-console
    console.log(
      JSON.stringify({ smoke: 'stack-c', ...timings }, null, 0),
    );
  });

  it('publish, restart process, retrieve still ranks (pg + neo4j)', async () => {
    const marker = `boleto-multa-smoke-${Date.now()}`;
    let app = (await buildApp(envStrict)) as FastifyInstance & {
      knowledgeStore: KnowledgeDocStore;
    };
    await app.ready();

    const t0 = performance.now();
    const published = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/publish',
      headers: auth,
      payload: {
        title: 'Política boleto smoke',
        body: `${marker}: boleto vencido exige multa e citação do playbook financeiro.`,
        approved: true,
      },
    });
    timings.publishMs = Math.round(performance.now() - t0);
    expect(published.statusCode).toBe(201);
    const body = published.json() as { backend: string; id: string };
    expect(body.backend).toBe('postgres');
    expect(body.id).toBeTruthy();

    await app.close();

    const t1 = performance.now();
    app = (await buildApp(envStrict)) as FastifyInstance & {
      knowledgeStore: KnowledgeDocStore;
    };
    await app.ready();
    timings.restartMs = Math.round(performance.now() - t1);

    const t2 = performance.now();
    const retrieved = await app.inject({
      method: 'POST',
      url: '/api/v1/knowledge/retrieve',
      headers: auth,
      payload: { query: `${marker} boleto multa`, limit: 5 },
    });
    timings.retrieveMs = Math.round(performance.now() - t2);

    expect(retrieved.statusCode).toBe(200);
    const result = retrieved.json() as {
      backend: string;
      citations: Array<{ snippet?: string; title?: string }>;
      mode: string;
    };
    expect(result.backend).toBe('postgres');
    expect(result.citations.length).toBeGreaterThan(0);
    const hay = JSON.stringify(result.citations).toLowerCase();
    expect(hay).toContain('boleto');

    await app.close();
  }, 120_000);
});
