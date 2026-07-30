import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';

describe('ai-gateway', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    app = await buildApp({
      PORT: '8005',
      SERVICE_NAME: 'ai-gateway',
      NEXUS_AUTH_MODE: 'dev',
      AI_PROVIDER: 'stub',
      LOG_LEVEL: 'silent',
    });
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

  it('stub completion returns citations', async () => {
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
    expect(body.citations.length).toBeGreaterThan(0);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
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
});
