import { z } from 'zod';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import { buildContextPack } from './agent/contextBuilder.js';
import type { KnowledgeDocStore } from './db/docStore.js';

const ingestBody = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
  approved: z.boolean().optional(),
  expires_at: z.string().datetime().nullable().optional(),
  classification: z
    .enum(['public', 'internal', 'confidential', 'restricted'])
    .optional(),
});

const retrieveBody = z.object({
  query: z.string().trim().min(1).max(500),
  limit: z.number().int().min(1).max(50).optional(),
});

const contextBody = z.object({
  query: z.string().trim().min(1).max(500),
  limit: z.number().int().min(1).max(50).optional(),
  max_chars: z.number().int().min(200).max(12_000).optional(),
});

export function registerKiRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  store: KnowledgeDocStore,
): void {
  async function publishHandler(request: FastifyRequest, reply: FastifyReply) {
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

    const { doc, chunk_count } = await store.publish({
      tenantId: request.principal!.tenantId,
      title: parsed.data.title,
      body: parsed.data.body,
      approved: parsed.data.approved,
      expiresAt: parsed.data.expires_at,
      classification: parsed.data.classification,
    });
    metrics.incDomainOp();
    return reply.status(201).send({
      id: doc.id,
      title: doc.title,
      approved: doc.approved,
      expires_at: doc.expires_at,
      version: doc.version,
      classification: doc.classification,
      chunk_count,
      indexed: true,
      backend: store.backend,
      correlation_id: request.correlationId,
    });
  }

  /** Ingestão no pipeline do agente (não CRUD de produto). */
  app.post('/api/v1/knowledge/documents', publishHandler);
  app.post('/api/v1/knowledge/publish', publishHandler);

  /** Catálogo de documentos indexados do tenant (metadados). */
  app.get('/api/v1/knowledge/documents', async (request) => {
    const limitRaw = Number(
      (request.query as { limit?: string }).limit ?? 50,
    );
    const limit = Number.isFinite(limitRaw) ? limitRaw : 50;
    const data = await store.list(request.principal!.tenantId, limit);
    metrics.incDomainOp();
    return {
      data,
      backend: store.backend,
      correlation_id: request.correlationId,
    };
  });

  /** API principal do agente — ranked citations. */
  app.post('/api/v1/knowledge/retrieve', async (request, reply) => {
    const parsed = retrieveBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'query required (1–500 chars).',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }
    const result = await store.retrieve(
      request.principal!.tenantId,
      parsed.data.query,
      parsed.data.limit ?? 8,
    );
    metrics.incDomainOp();
    return {
      query: parsed.data.query,
      mode: result.mode,
      citations: result.citations,
      backend: store.backend,
      correlation_id: request.correlationId,
    };
  });

  /** Context pack citável para AIG (retrieve + builder). */
  app.post('/api/v1/knowledge/context', async (request, reply) => {
    const parsed = contextBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'query required (1–500 chars).',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }
    const limit = parsed.data.limit ?? 8;
    const result = await store.retrieve(
      request.principal!.tenantId,
      parsed.data.query,
      limit,
    );
    const context_pack = buildContextPack(parsed.data.query, result.citations, {
      maxChars: parsed.data.max_chars,
      maxCitations: limit,
    });
    metrics.incDomainOp();
    return {
      query: parsed.data.query,
      mode: result.mode,
      citations: result.citations,
      context_pack,
      backend: store.backend,
      correlation_id: request.correlationId,
    };
  });

  /** Compat lexical — preferir POST /retrieve. */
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
      deprecated: true,
      prefer: 'POST /api/v1/knowledge/retrieve',
      correlation_id: request.correlationId,
    };
  });
}
