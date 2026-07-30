import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';

const JOURNEYS = [
  { id: 'onboarding', name: 'Onboarding', stages: ['welcome', 'verify', 'first_ticket'] },
  { id: 'renewal', name: 'Renovação', stages: ['nudge', 'offer', 'confirm'] },
] as const;

export function registerCxRoutes(app: FastifyInstance, metrics: MetricsRegistry): void {
  app.get('/api/v1/cx/journeys', async (request) => {
    metrics.incDomainOp();
    return {
      data: JOURNEYS,
      tenant_id: request.principal?.tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get('/api/v1/cx/summary', async (request) => {
    metrics.incDomainOp();
    return {
      nps: 42,
      csat: 3.8,
      open_journeys: JOURNEYS.length,
      tenant_id: request.principal?.tenantId,
      correlation_id: request.correlationId,
    };
  });
}
