import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';

type Doc = {
  id: string;
  tenant_id: string;
  title: string;
  body: string;
  created_at: string;
};

const ingestBody = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
});

/** In-memory index — Neo4j/embeddings adiado. */
const docs = new Map<string, Doc>();

export function registerKiRoutes(app: FastifyInstance, metrics: MetricsRegistry): void {
  app.post('/api/v1/knowledge/documents', async (request, reply) => {
    const parsed = ingestBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Invalid document payload.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }

    const doc: Doc = {
      id: randomUUID(),
      tenant_id: request.principal!.tenantId,
      title: parsed.data.title,
      body: parsed.data.body,
      created_at: new Date().toISOString(),
    };
    docs.set(doc.id, doc);
    metrics.incDomainOp();
    return reply.status(201).send({
      id: doc.id,
      title: doc.title,
      indexed: true,
      backend: 'memory',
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

    const tenantId = request.principal!.tenantId;
    const hits = [...docs.values()]
      .filter((d) => d.tenant_id === tenantId)
      .filter(
        (d) =>
          d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q),
      )
      .slice(0, 20)
      .map((d) => ({
        id: d.id,
        title: d.title,
        excerpt: d.body.slice(0, 160),
      }));

    metrics.incDomainOp();
    return {
      query: q,
      backend: 'memory',
      data: hits,
      correlation_id: request.correlationId,
    };
  });
}

export function __clearDocsForTests(): void {
  docs.clear();
}
