import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/observability/logger.js';

const logger = createLogger('analytics-test', 'silent');

async function makeApp(): Promise<FastifyInstance> {
  const config = {
    ...loadConfig({ NEXUS_AUTH_MODE: 'dev', SERVICE_NAME: 'analytics' }),
    databasePath: ':memory:',
    authMode: 'dev' as const,
    ticketIntelligenceUrl: null,
    billingUrl: null,
  };
  return buildApp({ config, logger, databasePath: ':memory:' });
}

function sso(extra: Record<string, string> = {}) {
  return {
    authorization: 'Bearer core-token',
    'x-tenant-id': '01TENANTANALYTICS000000001',
    'x-user-id': '7',
    'x-tenant-role': 'member',
    ...extra,
  };
}

describe('analytics API', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await app.close();
  });

  it('health + correlation (RNF-NX-005)', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-correlation-id': 'corr-an-1' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-correlation-id']).toBe('corr-an-1');
    expect(res.headers['x-service']).toBe('analytics');
  });

  it('overview requires SSO bearer (no service login)', async () => {
    app = await makeApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/analytics/overview' });
    expect(res.statusCode).toBe(401);
  });

  it('returns demo catalog with integer money and null live without peers', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/analytics/overview?period=30',
      headers: sso({ 'x-correlation-id': 'corr-ov-1' }),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.source).toMatch(/^demo_catalog/);
    expect(body.period_days).toBe(30);
    expect(body.kpis.nps).toBe(52);
    expect(body.weeks).toHaveLength(4);
    expect(body.accounts).toHaveLength(8);
    expect(Number.isInteger(body.kpis.revenue_minor)).toBe(true);
    expect(Number.isInteger(body.accounts[0].mrr_minor)).toBe(true);
    for (const row of body.accounts as Array<{ mrr_minor: number }>) {
      expect(Number.isInteger(row.mrr_minor)).toBe(true);
    }
    for (const w of body.weeks as Array<{ revenue_minor: number }>) {
      expect(Number.isInteger(w.revenue_minor)).toBe(true);
    }
    expect(body.live.open_tickets).toBeNull();
    expect(body.live.has_subscription).toBeNull();
    expect(res.headers['x-correlation-id']).toBe('corr-ov-1');
  });

  it('invalid period defaults to 30', async () => {
    app = await makeApp();
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/analytics/overview?period=15',
      headers: sso(),
    });
    expect(res.json().period_days).toBe(30);
  });
});
