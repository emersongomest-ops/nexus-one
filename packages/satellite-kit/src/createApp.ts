import Fastify, {
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
} from 'fastify';
import { randomUUID } from 'node:crypto';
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
    /**
     * TYPE-01 — o `Logger` do pino e o `FastifyBaseLogger` são estruturalmente o mesmo
     * contrato (o Fastify modela o dele em cima do pino), mas o `FastifyInstance` é
     * INVARIANTE no parâmetro de logger. Sem esta anotação, a instância era inferida como
     * `FastifyInstance<..., Logger, ...>` e deixava de ser atribuível ao `FastifyInstance`
     * padrão que os helpers (`registerAuth`, `registerCorrelation`, `registerBrowserCors`)
     * e o próprio tipo de retorno esperam.
     */
    loggerInstance: logger as FastifyBaseLogger,
    /**
     * TYPE-01 — isto retornava `undefined` quando não havia header de correlação. O tipo
     * do Fastify exige `string`, e o `undefined` não era só uma imprecisão de tipagem:
     * o Fastify NÃO gera id de fallback nesse caso, ele aceita o undefined. Resultado
     * observado nos logs: toda request sem `x-correlation-id` de entrada saía **sem
     * `reqId`** (era o caso de `/health`, `/metrics` e de qualquer chamada que não viesse
     * pelo BFF), quebrando a rastreabilidade justamente nas chamadas internas.
     *
     * Como bônus, o erro de tipo aqui derrubava a resolução de sobrecarga do `Fastify()`
     * e fazia o TS inferir a instância como Http2 — origem em cascata de 6 dos 8 erros
     * de tipo do pacote.
     */
    genReqId: (req) =>
      (req.headers['x-correlation-id'] as string | undefined)?.trim() ||
      (req.headers['x-request-id'] as string | undefined)?.trim() ||
      randomUUID(),
  });

  app.decorate('satelliteConfig', config);
  app.decorate('metrics', metrics);

  registerBrowserCors(app, corsOrigins);

  app.addHook('onRequest', async (request) => {
    metrics.incHttpRequest();
    (request as { _startedAt?: number })._startedAt = Date.now();
  });

  // Security review P2 (2nd pass) — every satellite built on this factory (ai-gateway,
  // customer-experience, workflow-engine, knowledge-intelligence) was missing baseline HTTP
  // security headers that Laravel/notification already set. These are pure JSON APIs (no HTML
  // ever rendered), so the CSP can be maximally strict — there's nothing legitimate for a
  // browser to execute or embed from these origins.
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
  });
  app.addHook('onResponse', async (request, reply) => {
    if (reply.statusCode >= 400) {
      metrics.incHttpError();
    }
    const started = (request as { _startedAt?: number })._startedAt;
    const durationMs = started != null ? Date.now() - started : undefined;
    request.log.info(
      {
        service: config.serviceName,
        correlation_id: request.correlationId,
        tenant_id: request.principal?.tenantId,
        user_id: request.principal?.userId,
        route: request.routeOptions?.url ?? request.url,
        method: request.method,
        status: reply.statusCode,
        duration_ms: durationMs,
      },
      'http_request',
    );
    reply.header('X-Service', config.serviceName);
  });

  // TYPE-01 — sem anotar `error`, o TS não conseguia inferir o genérico de
  // `setErrorHandler` e caía em `unknown`, tornando `error.message` um erro de tipo.
  // `FastifyError` já traz `statusCode?: number` e `code: string`, então os casts
  // manuais que existiam aqui deixaram de ser necessários.
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const statusCode = error.statusCode ?? 500;
    const code = error.code ?? 'INTERNAL_ERROR';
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
