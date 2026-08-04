import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import { ConversationStore } from '../src/conversationStore.js';

/**
 * Security review P1 (2nd pass) — completions/stream had no rate limit, quota, or concurrency
 * cap, so any authenticated tenant member could generate unbounded OpenRouter cost. This proves
 * the per-tenant+user window actually rejects with 429 once exceeded, and that a different
 * actor is unaffected.
 */
describe('ai-gateway completions rate limiting', () => {
  let app: FastifyInstance;

  const auth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-rate-demo',
    'x-user-id': '1',
  };
  const otherAuth = {
    authorization: 'Bearer lab',
    'x-tenant-id': 'ten-rate-demo',
    'x-user-id': '2',
  };

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    const dbPath = join(mkdtempSync(join(tmpdir(), 'aig-rate-')), 'test.sqlite');
    const store = new ConversationStore(dbPath);
    app = await buildApp(
      {
        PORT: '8005',
        SERVICE_NAME: 'ai-gateway',
        NEXUS_AUTH_MODE: 'dev',
        AI_PROVIDER: 'stub',
        LOG_LEVEL: 'silent',
        DATABASE_PATH: dbPath,
        AI_RATE_LIMIT_MAX: '2',
        AI_RATE_LIMIT_WINDOW_MS: '60000',
      },
      { conversationStore: store, searchKnowledge: async () => ({ citations: [], contextPack: '' }) },
    );
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects the 3rd request from the same tenant+user within the window (429)', async () => {
    const payload = { prompt: 'hello there', prompt_id: 'nx.tickets.suggest_reply' };

    const first = await app.inject({ method: 'POST', url: '/api/v1/ai/completions', headers: auth, payload });
    expect(first.statusCode).toBe(200);

    const second = await app.inject({ method: 'POST', url: '/api/v1/ai/completions', headers: auth, payload });
    expect(second.statusCode).toBe(200);

    const third = await app.inject({ method: 'POST', url: '/api/v1/ai/completions', headers: auth, payload });
    expect(third.statusCode).toBe(429);
    expect(third.json().error).toBe('RATE_LIMITED');
    expect(third.headers['retry-after']).toBeDefined();
  });

  it('a different user in the same tenant has an independent quota', async () => {
    const payload = { prompt: 'independent quota check', prompt_id: 'nx.tickets.suggest_reply' };
    const res = await app.inject({ method: 'POST', url: '/api/v1/ai/completions', headers: otherAuth, payload });
    expect(res.statusCode).toBe(200);
  });
});
