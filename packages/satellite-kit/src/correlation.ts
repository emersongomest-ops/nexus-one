import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
  }
}

export function registerCorrelation(app: FastifyInstance, serviceName: string): void {
  app.addHook('onRequest', async (request) => {
    const incoming =
      (request.headers['x-correlation-id'] as string | undefined) ??
      (request.headers['x-request-id'] as string | undefined);
    request.correlationId = incoming?.trim() || randomUUID();
  });

  app.addHook('onRequest', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Correlation-Id', request.correlationId);
    reply.header('X-Service', serviceName);
    return payload;
  });
}
