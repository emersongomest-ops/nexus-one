import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createLogger } from '../src/logger.js';
import { createSatelliteApp } from '../src/createApp.js';
import { registerErasureRoute } from '../src/erasure.js';

describe('registerErasureRoute — ADR-NX-029 shared DSAR fan-out target', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  async function buildApp(internalToken: string | null, onErase = () => ({})) {
    app = await createSatelliteApp({
      config: {
        port: 0,
        logLevel: 'silent',
        serviceName: 'customer-experience',
        authMode: 'dev',
        coreIntrospectUrl: 'http://127.0.0.1:9/me',
      },
      logger: createLogger('customer-experience', 'silent'),
      registerRoutes: (fastify) => {
        registerErasureRoute(fastify, {
          serviceName: 'customer-experience',
          internalToken,
          onErase,
        });
      },
    });
    return app;
  }

  it('503s when the internal token is not configured', async () => {
    await buildApp(null);
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      payload: { user_id: '42' },
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().error).toBe('INTERNAL_TOKEN_MISSING');
  });

  it('401s when the provided token does not match', async () => {
    await buildApp('secret-token');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'wrong' },
      payload: { user_id: '42' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('UNAUTHORIZED');
  });

  it('422s when user_id is missing', async () => {
    await buildApp('secret-token');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-token' },
      payload: {},
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('VALIDATION_ERROR');
  });

  it('bypasses tenant auth entirely — no Bearer/X-Tenant-Id required', async () => {
    await buildApp('secret-token');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-token' },
      payload: { user_id: '42' },
    });
    expect(res.statusCode).toBe(200);
  });

  it('calls onErase and merges its result into the response envelope', async () => {
    const onErase = vi.fn().mockReturnValue({ rows_deleted: 3 });
    await buildApp('secret-token', onErase);
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-token' },
      payload: { user_id: '42' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      erased: true,
      service: 'customer-experience',
      user_id: '42',
      rows_deleted: 3,
    });
    expect(onErase).toHaveBeenCalledWith('42', { email: null, name: null });
  });

  it('passes email/name subject hints through to onErase when Core sends them', async () => {
    const onErase = vi.fn().mockReturnValue({});
    await buildApp('secret-token', onErase);
    await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-token' },
      payload: { user_id: '42', email: 'person@example.com', name: 'Person' },
    });
    expect(onErase).toHaveBeenCalledWith('42', {
      email: 'person@example.com',
      name: 'Person',
    });
  });

  it('supports an async onErase', async () => {
    await buildApp('secret-token', async () => {
      await Promise.resolve();
      return { note: 'async_ok' };
    });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-token' },
      payload: { user_id: '7' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().note).toBe('async_ok');
  });
});
