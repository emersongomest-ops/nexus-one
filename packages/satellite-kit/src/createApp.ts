import Fastify, { type FastifyInstance } from 'fastify';
import type { Logger } from 'pino';
import { registerAuth, type SatelliteAuthConfig } from './auth.js';
import { registerCorrelation } from './correlation.js';
import { parseAllowedOrigins, registerBrowserCors } from './cors.js';
import { MetricsRegistry } from './metrics.js';

export type SatelliteConfig = SatelliteAuthConfig & {
  port: number;
  logLevel: string;
  corsAllowedOrigins?: string[];
};

declare module 'fastify' {
  interface FastifyInstance {
    satelliteConfig: SatelliteConfig;
    metrics: MetricsRegistry;
  }
}

export type CreateSatelliteAppOptions = {
  config: SatelliteConfig;
  logger: Logger;
  registerRoutes: (app: FastifyInstance, metrics: MetricsRegistry) => void | Promise<void>;
};

export async function createSatelliteApp(
  options: CreateSatelliteAppOptions,
): Promise<FastifyInstance> {
  const { config, logger } = options;
  const metrics = new MetricsRegistry();
  const corsOrigins = config.corsAllowedOrigins ?? parseAllowedOrigins();

  const app = Fastify({
    loggerInstance: logger,
    genReqId: (req) =>
      (req.headers['x-correlation-id'] as string | undefined)?.trim() ||
      (req.headers['x-request-id'] as string | undefined)?.trim() ||
      undefined,
  });

  app.decorate('satelliteConfig', config);
  app.decorate('metrics', metrics);

  registerBrowserCors(app, corsOrigins);

  app.addHook('onRequest', async () => {
    metrics.incHttpRequest();
  });
  app.addHook('onResponse', async (_req, reply) => {
    if (reply.statusCode >= 400) {
      metrics.incHttpError();
    }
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

  registerCorrelation(app, config.serviceName);
  registerAuth(app, config);

  app.get('/health', async () => ({ status: 'ok', service: config.serviceName }));
  app.get('/up', async () => ({ status: 'up', service: config.serviceName }));
  app.get('/metrics', async () => metrics.snapshot());

  await options.registerRoutes(app, metrics);

  return app;
}
