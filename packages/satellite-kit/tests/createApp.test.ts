import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createLogger } from '../src/logger.js';
import { createSatelliteApp } from '../src/createApp.js';

describe('createSatelliteApp log + X-Service contract', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('health exposes distinct service and X-Service header', async () => {
    app = await createSatelliteApp({
      config: {
        port: 0,
        logLevel: 'silent',
        serviceName: 'ai-gateway',
        authMode: 'dev',
        coreIntrospectUrl: 'http://127.0.0.1:9/me',
      },
      logger: createLogger('ai-gateway', 'silent'),
      registerRoutes: () => {},
    });

    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', service: 'ai-gateway' });
    expect(res.headers['x-service']).toBe('ai-gateway');
    expect(res.headers['x-correlation-id']).toBeTruthy();
  });

  it('second satellite keeps its own service label', async () => {
    app = await createSatelliteApp({
      config: {
        port: 0,
        logLevel: 'silent',
        serviceName: 'workflow-engine',
        authMode: 'dev',
        coreIntrospectUrl: 'http://127.0.0.1:9/me',
      },
      logger: createLogger('workflow-engine', 'silent'),
      registerRoutes: () => {},
    });

    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.json().service).toBe('workflow-engine');
    expect(res.headers['x-service']).toBe('workflow-engine');
  });
});
