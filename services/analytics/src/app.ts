import Fastify, { type FastifyInstance } from 'fastify';
import type { Logger } from 'pino';
import type { AppConfig } from './config.js';
import { openDatabase, type SqliteDb } from './db/client.js';
import { MetricsRegistry } from './observability/metrics.js';
import { registerCorrelation } from './http/correlation.js';
import { parseAllowedOrigins, registerBrowserCors } from './http/cors.js';
import { registerOverviewRoutes } from './http/overview.js';
import { registerAuth, registerErasureRoute } from '@nexus-one/satellite-kit';

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig;
    metrics: MetricsRegistry;
    db: SqliteDb;
  }
}

export type BuildAppOptions = {
  config: AppConfig;
  logger: Logger;
  databasePath?: string;
};

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const config = options.config;
  const db = openDatabase(options.databasePath ?? config.databasePath);
  const metrics = new MetricsRegistry();

  const app = Fastify({
    loggerInstance: options.logger,
    genReqId: (req) =>
      (req.headers['x-correlation-id'] as string | undefined)?.trim() ||
      (req.headers['x-request-id'] as string | undefined)?.trim() ||
      undefined,
  });

  app.decorate('config', config);
  app.decorate('metrics', metrics);
  app.decorate('db', db);

  registerBrowserCors(app, parseAllowedOrigins());

  app.addHook('onRequest', async () => {
    metrics.incHttpRequest();
  });
  app.addHook('onResponse', async (_req, reply) => {
    if (reply.statusCode >= 400) {
      metrics.incHttpError();
    }
  });

  // Security review P2 (2nd pass) — this service builds its Fastify app manually (not via
  // satellite-kit's createSatelliteApp), so it needs the same baseline headers directly.
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
    const code = (error as { code?: string }).code ?? 'INTERNAL_ERROR';
    request.log.error(
      {
        err: error,
        correlation_id: request.correlationId,
        tenant_id: request.principal?.tenantId,
      },
      error.message,
    );
    if (!reply.sent) {
      void reply.status(statusCode).send({
        message: statusCode >= 500 ? 'Internal server error.' : error.message,
        error: code,
        correlation_id: request.correlationId,
      });
    }
  });

  registerCorrelation(app);
  // SRP review (R6) — was a local fork of satellite-kit's auth.ts + introspectGate.ts
  // (~250 duplicated lines, byte-identical apart from the missing capabilities/platformSuper
  // fields). The same fork in ticket-intelligence silently broke capability enforcement there,
  // so both are now on the kit — one implementation, one place to fix.
  registerAuth(app, {
    serviceName: config.serviceName,
    authMode: config.authMode,
    coreIntrospectUrl: config.coreIntrospectUrl,
  });

  app.get('/health', async () => ({ status: 'ok', service: config.serviceName }));
  app.get('/up', async () => ({ status: 'up', service: config.serviceName }));
  app.get('/metrics', async () => metrics.snapshot());

  registerOverviewRoutes(app, metrics);

  /** ADR-NX-029 — overview/catalog data is tenant-aggregate, not per-user PII. */
  registerErasureRoute(app, {
    serviceName: config.serviceName,
    internalToken: config.internalToken,
    onErase: () => ({
      note: 'no_pii_duplicated_analytics_data_is_tenant_aggregate',
    }),
  });

  app.addHook('onClose', async () => {
    db.close();
  });

  return app;
}
