import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createLogger } from '../src/logger.js';
import { createSatelliteApp } from '../src/createApp.js';
import { registerErasureRoute, verifyInternalToken } from '../src/erasure.js';

describe('verifyInternalToken — SEC4-01 timing-safe internal token compare', () => {
  it('returns true when tokens match exactly', () => {
    expect(verifyInternalToken('secret-token', 'secret-token')).toBe(true);
  });

  it('returns false when tokens differ but have the same length', () => {
    expect(verifyInternalToken('secret-token', 'secret-tokeN')).toBe(false);
  });

  it('returns false when the provided token is shorter than expected', () => {
    expect(verifyInternalToken('secret-token', 'secret')).toBe(false);
  });

  it('returns false when the provided token is longer than expected', () => {
    expect(verifyInternalToken('secret-token', 'secret-token-extra')).toBe(false);
  });

  it('returns false when the provided token is empty', () => {
    expect(verifyInternalToken('secret-token', '')).toBe(false);
  });

  it('returns false when the expected token is empty', () => {
    expect(verifyInternalToken('', 'secret-token')).toBe(false);
  });

  it('returns false when both tokens are empty', () => {
    expect(verifyInternalToken('', '')).toBe(false);
  });

  it('never throws on length mismatches (would leak a timing/exception oracle)', () => {
    expect(() => verifyInternalToken('a', 'a'.repeat(5000))).not.toThrow();
    expect(verifyInternalToken('a', 'a'.repeat(5000))).toBe(false);
  });

  it('is not fooled by prototype/own-property tricks on strings', () => {
    // eslint-disable-next-line no-new-wrappers
    const provided = new String('secret-token').toString();
    expect(verifyInternalToken('secret-token', provided)).toBe(true);
  });
});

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

  it('401s when the provided token has the same length as expected but differs (SEC4-01)', async () => {
    await buildApp('secret-token');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/internal/erasure',
      headers: { 'x-nexus-internal-token': 'secret-tokeN' },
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
