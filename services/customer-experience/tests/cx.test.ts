import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { __resetIntrospectGateForTests } from '@nexus-one/satellite-kit';
import { buildApp } from '../src/app.js';

describe('customer-experience', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    __resetIntrospectGateForTests();
    app = await buildApp({
      PORT: '8002',
      SERVICE_NAME: 'customer-experience',
      NEXUS_AUTH_MODE: 'dev',
      LOG_LEVEL: 'silent',
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
  });

  it('summary requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/cx/summary' });
    expect(res.statusCode).toBe(401);
  });

  it('summary with dev auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/cx/summary',
      headers: {
        authorization: 'Bearer lab',
        'x-tenant-id': 'ten-demo',
        'x-user-id': '1',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().nps).toBeTypeOf('number');
  });
});
