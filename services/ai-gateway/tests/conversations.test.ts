import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';
import { ConversationStore } from '../src/conversationStore.js';

const authA = {
  authorization: 'Bearer lab',
  'x-tenant-id': 'ten-demo',
  'x-user-id': '1',
};

const authB = {
  authorization: 'Bearer lab',
  'x-tenant-id': 'ten-demo',
  'x-user-id': '2',
};

describe('conversation state', () => {
  let app: FastifyInstance;
  let store: ConversationStore;
  let dbPath: string;

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    dbPath = join(mkdtempSync(join(tmpdir(), 'aig-conv-')), 'test.sqlite');
    store = new ConversationStore(dbPath);
    app = await buildApp(
      {
        PORT: '8005',
        SERVICE_NAME: 'ai-gateway',
        NEXUS_AUTH_MODE: 'dev',
        AI_PROVIDER: 'stub',
        LOG_LEVEL: 'silent',
        DATABASE_PATH: dbPath,
        NEXUS_INTERNAL_TOKEN: 'lab-erase-token',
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

  it('create → complete → list → get → rename → delete', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/conversations',
      headers: authA,
      payload: { prompt_id: 'nx.generic.assist', title: '' },
    });
    expect(created.statusCode).toBe(201);
    const conv = created.json();
    expect(conv.id).toBeTruthy();

    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authA,
      payload: {
        prompt: 'primeira pergunta sobre boleto',
        prompt_id: 'nx.generic.assist',
        conversation_id: conv.id,
      },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().conversation_id).toBe(conv.id);
    expect(first.json().title).toMatch(/primeira pergunta/i);

    const second = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authA,
      payload: {
        prompt: 'segunda pergunta',
        conversation_id: conv.id,
      },
    });
    expect(second.statusCode).toBe(200);
    expect(second.json().turns_received).toBeGreaterThanOrEqual(2);
    expect(second.json().answer).toMatch(/continuando a conversa/);

    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/conversations?include_messages=1',
      headers: authA,
    });
    expect(list.statusCode).toBe(200);
    const rows = list.json().data as Array<{ id: string; message_count: number }>;
    expect(rows.some((r) => r.id === conv.id && r.message_count >= 4)).toBe(
      true,
    );

    const detail = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/conversations/${conv.id}`,
      headers: authA,
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().messages.length).toBeGreaterThanOrEqual(4);

    const renamed = await app.inject({
      method: 'PATCH',
      url: `/api/v1/ai/conversations/${conv.id}`,
      headers: authA,
      payload: { title: 'Meu chat renomeado' },
    });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().title).toBe('Meu chat renomeado');
    expect(renamed.json().title_manual).toBe(true);

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/ai/conversations/${conv.id}`,
      headers: authA,
    });
    expect(deleted.statusCode).toBe(204);

    const missing = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/conversations/${conv.id}`,
      headers: authA,
    });
    expect(missing.statusCode).toBe(404);
  });

  it('blocks IDOR across users in same tenant', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/conversations',
      headers: authA,
      payload: { title: 'privado A' },
    });
    const id = created.json().id as string;

    await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authA,
      payload: { prompt: 'segredo do user 1', conversation_id: id },
    });

    const peek = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/conversations/${id}`,
      headers: authB,
    });
    expect(peek.statusCode).toBe(404);

    const patch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/ai/conversations/${id}`,
      headers: authB,
      payload: { title: 'hack' },
    });
    expect(patch.statusCode).toBe(404);

    const peekComplete = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authB,
      payload: { prompt: 'tentativa', conversation_id: id },
    });
    expect(peekComplete.statusCode).toBe(404);

    const listB = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/conversations',
      headers: authB,
    });
    expect(listB.statusCode).toBe(200);
    expect(
      (listB.json().data as Array<{ id: string }>).some((r) => r.id === id),
    ).toBe(false);
  });

  it('completions without client messages keep multi-turn from store', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/conversations',
      headers: authA,
      payload: {},
    });
    const id = created.json().id as string;

    await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authA,
      payload: { prompt: 'turn one', conversation_id: id },
    });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: authA,
      payload: { prompt: 'turn two', conversation_id: id },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().turns_received).toBeGreaterThanOrEqual(3);
    expect(res.json().answer).toMatch(/continuando a conversa/);
  });

  it('internal erasure deletes owned conversations (ADR-NX-029)', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/conversations',
      headers: authA,
      payload: { title: 'to erase' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id as string;

    const denied = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      payload: { user_id: '1' },
    });
    expect(denied.statusCode).toBe(401);

    // SEC4-01 — same-length wrong token must be rejected too, not just a
    // missing/short one (guards against a naive `!==` timing side-channel).
    const wrongSameLength = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'lab-erase-tokeN' },
      payload: { user_id: '1' },
    });
    expect(wrongSameLength.statusCode).toBe(401);

    // SEC4-01 — a token with a different length must not throw (would happen
    // with a naive crypto.timingSafeEqual call on mismatched buffer lengths).
    const wrongDifferentLength = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'short' },
      payload: { user_id: '1' },
    });
    expect(wrongDifferentLength.statusCode).toBe(401);

    const erased = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'lab-erase-token' },
      payload: { user_id: '1' },
    });
    expect(erased.statusCode).toBe(200);
    expect(erased.json().conversations_deleted).toBeGreaterThanOrEqual(1);

    const get = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/conversations/${id}`,
      headers: authA,
    });
    expect(get.statusCode).toBe(404);
  });
});
