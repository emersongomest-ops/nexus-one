import Fastify, { type FastifyInstance } from 'fastify';
import type { Logger } from 'pino';
import { CreateTicketAction } from './application/createTicket.js';
import { EvaluateFirstResponseSlaAction } from './application/evaluateFirstResponseSla.js';
import { GetTicketDashboardAction } from './application/getTicketDashboard.js';
import { MarkTicketSlaBreachedAction } from './application/markSlaBreached.js';
import { ReplyToTicketAction } from './application/replyToTicket.js';
import { UpdateTicketStatusAction } from './application/updateTicketStatus.js';
import type { AppConfig } from './config.js';
import { openTicketStore } from './db/openStore.js';
import type { TiStore } from './db/tiStore.js';
import {
  DomainEvents,
  createCoreSlaNotifier,
  createCoreTicketOpenedNotifier,
} from './observability/events.js';
import { MetricsRegistry } from './observability/metrics.js';
import { registerBoardRoutes } from './http/boards.js';
import { registerCorrelation } from './http/correlation.js';
import { parseAllowedOrigins, registerBrowserCors } from './http/cors.js';
import { registerGmudRoutes } from './http/gmuds.js';
import { registerTicketRoutes } from './http/tickets.js';
import { registerAuth, registerErasureRoute } from '@nexus-one/satellite-kit';
import { startSlaScheduler } from './scheduler.js';

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig;
    metrics: MetricsRegistry;
    tickets: TiStore;
  }
}

export type BuildAppOptions = {
  config: AppConfig;
  logger: Logger;
  databasePath?: string;
  databaseUrl?: string | null;
  notifyCore?: import('./observability/events.js').CoreBroadcastNotifier;
  notifyCoreTicketOpened?: import('./observability/events.js').CoreTicketOpenedNotifier;
};

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const config = options.config;
  const tickets = await openTicketStore({
    databaseUrl: options.databaseUrl ?? config.databaseUrl,
    databasePath: options.databasePath ?? config.databasePath,
  });
  const metrics = new MetricsRegistry();
  const notifyCore =
    options.notifyCore ??
    createCoreSlaNotifier({
      coreBroadcastUrl: config.coreBroadcastUrl,
      internalToken: config.internalToken,
    });
  const notifyCoreTicketOpened =
    options.notifyCoreTicketOpened ??
    createCoreTicketOpenedNotifier({
      coreBroadcastUrl: config.coreBroadcastUrl,
      internalToken: config.internalToken,
    });
  const events = new DomainEvents(options.logger, metrics, notifyCore, notifyCoreTicketOpened);
  const createTicket = new CreateTicketAction(
    tickets,
    metrics,
    config.slaFirstResponseHours,
    events,
  );
  const markSlaBreached = new MarkTicketSlaBreachedAction(tickets, events);
  const updateStatus = new UpdateTicketStatusAction(tickets);
  const replyToTicket = new ReplyToTicketAction(tickets);
  const evaluateSla = new EvaluateFirstResponseSlaAction(tickets, events);
  const atRiskMs = config.slaAtRiskMinutes * 60 * 1000;
  const dashboard = new GetTicketDashboardAction(tickets, evaluateSla, atRiskMs, tickets);

  const app = Fastify({
    loggerInstance: options.logger,
    genReqId: (req) =>
      (req.headers['x-correlation-id'] as string | undefined)?.trim() ||
      (req.headers['x-request-id'] as string | undefined)?.trim() ||
      undefined,
  });

  app.decorate('config', config);
  app.decorate('metrics', metrics);
  app.decorate('tickets', tickets);

  registerBrowserCors(app, parseAllowedOrigins());

  app.addHook('onRequest', async () => {
    metrics.incHttpRequest();
  });

  app.addHook('onResponse', async (_request, reply) => {
    if (reply.statusCode >= 400) {
      metrics.incHttpError();
    }
  });

  // SRP review (R6) — the baseline security headers used to be set twice per request: once
  // here and once in registerCorrelation's own onRequest hook (which this service already
  // calls below). Removed the duplicate; registerCorrelation owns response hardening.

  app.setErrorHandler((error, request, reply) => {
    const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
    const code = (error as { code?: string }).code ?? 'INTERNAL_ERROR';
    request.log.error(
      {
        err: error,
        correlation_id: request.correlationId,
        tenant_id: request.principal?.tenantId,
        user_id: request.principal?.userId,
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
  // SRP review (R6) — this service used to fork satellite-kit's auth.ts + introspectGate.ts
  // (~300 duplicated lines). That fork is why Core's `capabilities` never reached this
  // service's principal and the tickets.manage gate silently did nothing. Now on the kit.
  registerAuth(app, {
    serviceName: config.serviceName,
    authMode: config.authMode,
    coreIntrospectUrl: config.coreIntrospectUrl,
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: config.serviceName,
  }));

  app.get('/up', async () => ({
    status: 'up',
    service: config.serviceName,
  }));

  app.get('/metrics', async () => metrics.snapshot());

  /**
   * ADR-NX-033 — Core DSAR fan-out. Redact free-text authored by the subject
   * (message bodies + ticket subject/description) and clear assignee links.
   * Opaque numeric user ids stay; Core already anonymized the account.
   */
  registerErasureRoute(app, {
    serviceName: config.serviceName,
    internalToken: config.internalToken,
    onErase: (userId) => tickets.eraseSubject(userId),
  });

  registerTicketRoutes(app, {
    tickets,
    createTicket,
    markSlaBreached,
    updateStatus,
    replyToTicket,
    evaluateSla,
    dashboard,
    atRiskMs,
  });
  registerBoardRoutes(app, tickets);
  registerGmudRoutes(app, tickets);

  const scheduler =
    config.slaSchedulerIntervalMs > 0
      ? startSlaScheduler({
          tickets,
          evaluateSla,
          logger: options.logger,
          intervalMs: config.slaSchedulerIntervalMs,
        })
      : null;

  app.addHook('onClose', async () => {
    scheduler?.stop();
    await tickets.close();
  });

  return app;
}
