import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import type { KnowledgeDocStore } from './db/docStore.js';

const ingestBody = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
  approved: z.boolean().optional(),
  expires_at: z.string().datetime().nullable().optional(),
});

export function registerKiRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  store: KnowledgeDocStore,
): void {
  app.post('/api/v1/knowledge/documents', async (request, reply) => {
    const parsed = ingestBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message:
          'Invalid document payload (title 1–200 chars, body 1–20000 chars).',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }

    const doc = await store.create({
      tenantId: request.principal!.tenantId,
      title: parsed.data.title,
      body: parsed.data.body,
      approved: parsed.data.approved,
      expiresAt: parsed.data.expires_at,
    });
    metrics.incDomainOp();
    return reply.status(201).send({
      id: doc.id,
      title: doc.title,
      approved: doc.approved,
      expires_at: doc.expires_at,
      indexed: true,
      backend: store.backend,
      correlation_id: request.correlationId,
    });
  });

  app.get<{ Querystring: { q?: string } }>('/api/v1/knowledge/search', async (request, reply) => {
    const q = (request.query.q ?? '').trim().toLowerCase();
    if (!q || q.length > 200) {
      return reply.status(422).send({
        message: 'Query q required (1–200 chars).',
        error: 'VALIDATION_ERROR',
        correlation_id: request.correlationId,
      });
    }

    const hits = await store.search(request.principal!.tenantId, q, 20);
    metrics.incDomainOp();
    return {
      query: q,
      backend: store.backend,
      data: hits,
      correlation_id: request.correlationId,
    };
  });
}
