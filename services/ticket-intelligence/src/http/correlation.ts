import type { FastifyInstance, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
  }
}

export function registerCorrelation(app: FastifyInstance): void {
  app.addHook('onRequest', async (request) => {
    const incoming =
      (request.headers['x-correlation-id'] as string | undefined) ??
      (request.headers['x-request-id'] as string | undefined);
    request.correlationId = incoming?.trim() || randomUUID();
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Correlation-Id', request.correlationId);
    reply.header('X-Service', app.config.serviceName);
    return payload;
  });
}

export function getCorrelationId(request: FastifyRequest): string {
  return request.correlationId;
}
