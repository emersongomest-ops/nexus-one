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
    expect(done?.data.stream_id).toBeTruthy();
    expect(String(done?.data.room ?? '')).toMatch(/^tenant\./);
    expect(done?.data.moderation_buffered).toBe(true);
    const meta = events.find((e) => e.event === 'meta');
    expect(meta?.data.moderation_buffered).toBe(true);
  });

  it('buffers OpenRouter stream and refuses secret output (ADR-NX-035)', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({
          model: 'test-model',
          choices: [
            {
              message: {
                role: 'assistant',
                content: 'here is sk-abcdefghijklmnopqrstuvwxyz1234',
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;

    try {
      const dbPath = join(mkdtempSync(join(tmpdir(), 'aig-buf-')), 'test.sqlite');
      const localStore = new ConversationStore(dbPath);
      const localApp = await buildApp(
        {
          PORT: '8005',
          SERVICE_NAME: 'ai-gateway',
          NEXUS_AUTH_MODE: 'dev',
          AI_PROVIDER: 'openrouter',
          OPENROUTER_API_KEY: 'test-key',
          LOG_LEVEL: 'silent',
          DATABASE_PATH: dbPath,
        },
        {
          conversationStore: localStore,
          searchKnowledge: async () => ({ citations: [], contextPack: '' }),
        },
      );
      await localApp.ready();
      const res = await localApp.inject({
        method: 'POST',
        url: '/api/v1/ai/completions/stream',
        headers: {
          authorization: 'Bearer lab',
          'x-tenant-id': 'ten-demo',
          'x-user-id': '1',
        },
        payload: { prompt: 'say hello', prompt_id: 'nx.generic.assist' },
      });
      expect(res.statusCode).toBe(200);
      const events = parseSse(res.body);
      const tokenText = events
        .filter((e) => e.event === 'token')
        .map((e) => String(e.data.text ?? ''))
        .join('');
      expect(tokenText).not.toMatch(/sk-abcdefghijklmnopqrstuvwxyz1234/);
      expect(tokenText.toLowerCase()).toMatch(/guardrail|blocked|segurança|cannot share/);
      const done = events.find((e) => e.event === 'done');
      expect(done?.data.moderation_buffered).toBe(true);
      await localApp.close();
      localStore.close();
    } finally {
      globalThis.fetch = originalFetch;
    }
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

describe('ai completions SSE reverb fanout', () => {
  it('emits meta/token/done to Core fanout', async () => {
    const { __resetIntrospectGateForTests } = await import(
      '@nexus-one/satellite-kit'
    );
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { buildApp } = await import('../src/app.js');
    const { ConversationStore } = await import('../src/conversationStore.js');

    __resetIntrospectGateForTests();
    const calls: Array<{ phase: string; text?: string }> = [];
    const dbPath = join(mkdtempSync(join(tmpdir(), 'aig-fan-')), 'test.sqlite');
    const store = new ConversationStore(dbPath);
    const app = await buildApp(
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
        reverbFanout: async (payload) => {
          calls.push({ phase: payload.phase, text: payload.text });
        },
      },
    );
    await app.ready();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions/stream',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: { prompt: 'fanout please', prompt_id: 'nx.generic.assist' },
    });
    expect(res.statusCode).toBe(200);
    await new Promise((r) => setTimeout(r, 30));
    expect(calls.some((c) => c.phase === 'meta')).toBe(true);
    expect(calls.some((c) => c.phase === 'token')).toBe(true);
    expect(calls.some((c) => c.phase === 'done')).toBe(true);
    await app.close();
    store.close();
  });
});
