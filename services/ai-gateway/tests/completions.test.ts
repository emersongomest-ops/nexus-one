import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';

describe('ai-gateway', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    app = await buildApp(
      {
        PORT: '8005',
        SERVICE_NAME: 'ai-gateway',
        NEXUS_AUTH_MODE: 'dev',
        AI_PROVIDER: 'stub',
        LOG_LEVEL: 'silent',
      },
      {
        searchKnowledge: async ({ query }) => {
          if (query.toLowerCase().includes('boleto')) {
            return [
              {
                source: 'knowledge://doc-1',
                title: 'Política financeira',
                excerpt: 'Boleto vencido exige playbook.',
              },
            ];
          }
          return [];
        },
      },
    );
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health is public', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', service: 'ai-gateway' });
  });

  it('completions require auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      payload: { prompt: 'boleto venceu' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('stub completion returns KI citations when available', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: { prompt: 'meu boleto venceu', prompt_id: 'nx.finance.boleto' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.provider).toBe('stub');
    expect(body.citations_source).toBe('knowledge-intelligence');
    expect(body.citations).toEqual([
      {
        source: 'knowledge://doc-1',
        title: 'Política financeira',
        excerpt: 'Boleto vencido exige playbook.',
      },
    ]);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('honest empty citations when KI has no hits', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: {
        prompt: 'sem documentos relevantes',
        prompt_id: 'nx.tickets.suggest_reply',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().citations).toEqual([]);
  });

  it('stub ticket reply respects locale', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: {
        prompt: 'billing issue',
        prompt_id: 'nx.tickets.suggest_reply',
        locale: 'en',
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.locale).toBe('en');
    expect(body.answer).toMatch(/Hi — thanks for reaching out/);
  });

  it('rejects empty prompt', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: { prompt: '   ' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('echoes stable conversation_id and accepts messages history', async () => {
    const conversationId = 'conv-stable-1';
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/completions',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
      payload: {
        prompt: 'segunda pergunta',
        prompt_id: 'nx.generic.assist',
        conversation_id: conversationId,
        messages: [
          { role: 'user', content: 'primeira pergunta' },
          { role: 'assistant', content: 'resposta stub anterior' },
          { role: 'user', content: 'segunda pergunta' },
        ],
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.conversation_id).toBe(conversationId);
    expect(body.turns_received).toBe(3);
    expect(body.answer).toMatch(/continuando a conversa/);
  });
});
