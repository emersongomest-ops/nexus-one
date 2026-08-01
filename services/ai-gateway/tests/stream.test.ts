import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import { ConversationStore } from '../src/conversationStore.js';

function parseSse(raw: string): Array<{ event: string; data: Record<string, unknown> }> {
  const out: Array<{ event: string; data: Record<string, unknown> }> = [];
  for (const block of raw.split('\n\n')) {
    if (!block.trim()) continue;
    let event = 'message';
    const dataLines: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) continue;
    out.push({
      event,
      data: JSON.parse(dataLines.join('\n')) as Record<string, unknown>,
    });
  }
  return out;
}

describe('ai completions SSE', () => {
  let app: FastifyInstance;
  let store: ConversationStore;

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    const dbPath = join(mkdtempSync(join(tmpdir(), 'aig-sse-')), 'test.sqlite');
    store = new ConversationStore(dbPath);
    app = await buildApp(
      {
        PORT: '8005',
        SERVICE_NAME: 'ai-gateway',
        NEXUS_AUTH_MODE: 'dev',
        AI_PROVIDER: 'stub',
        LOG_LEVEL: 'silent',
        DATABASE_PATH: dbPath,
      },
      {
        conversationStore: store,
        searchKnowledge: async () => ({ citations: [], contextPack: '' }),
      },
    );
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    store.close();
  });

  it('streams meta, tokens and done for stub provider', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions/stream',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: {
        prompt: 'olá stream',
        prompt_id: 'nx.generic.assist',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    const events = parseSse(res.body);
    expect(events.some((e) => e.event === 'meta')).toBe(true);
    expect(events.filter((e) => e.event === 'token').length).toBeGreaterThan(0);
    const done = events.find((e) => e.event === 'done');
    expect(done?.data.answer).toMatch(/olá stream|Resposta stub/i);
    expect(done?.data.conversation_id).toBeTruthy();
  });

  it('requires auth on stream', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions/stream',
      payload: { prompt: 'x' },
    });
    expect(res.statusCode).toBe(401);
  });
});
