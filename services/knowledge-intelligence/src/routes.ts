import { z } from 'zod';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  allowsCapability,
  requireCapability,
  type MetricsRegistry,
} from '@nexus-one/satellite-kit';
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
  /** RN request: hidden from regular tenant members by default — see docStore.ts. */
  visible_to_users: z.boolean().optional(),
  /** KI-02 — mirrors PermissionProfile scope: tenant (default) | platform. */
  scope: z.enum(['tenant', 'platform']).optional().default('tenant'),
  /** Required when scope=platform — one published row per tenant (isolation preserved). */
  tenant_ids: z.array(z.string().trim().min(1).max(64)).min(1).max(50).optional(),
});

/**
 * Owner/admin/agent manage the knowledge catalog; a plain member only ever sees documents
 * opted into `visible_to_users`. Composition of "role ceiling AND capability" lives in
 * satellite-kit (`allowsCapability`), shared with every other satellite.
 *
 * Two shapes of the same rule, because this service needs it both ways:
 * - `requireKnowledgeManage` — a hard 403 gate on publishing (route preHandler).
 * - `allowsCapability(...)` inline on GET /documents, where the answer isn't allow/deny but
 *   *how much* to return: staff see everything, everyone else only visible_to_users rows.
 */
const requireKnowledgeManage = requireCapability('knowledge.manage', {
  message: 'Only owner/admin/agent can publish knowledge base documents.',
});

function resolvePublishTargets(
  principal: { tenantId: string; platformSuper?: boolean },
  scope: 'tenant' | 'platform',
  tenantIds: string[] | undefined,
): { ok: true; targets: string[] } | { ok: false; status: number; error: string; message: string } {
  if (scope === 'tenant') {
    return { ok: true, targets: [principal.tenantId] };
  }
  if (!principal.platformSuper) {
    return {
      ok: false,
      status: 403,
      error: 'PLATFORM_SUPER_REQUIRED',
      message: 'scope=platform requires platform.super.',
    };
  }
  const targets = [...new Set((tenantIds ?? []).map((id) => id.trim()).filter(Boolean))];
  if (targets.length === 0) {
    return {
      ok: false,
      status: 422,
      error: 'VALIDATION_ERROR',
      message: 'tenant_ids required (1–50) when scope=platform.',
    };
  }
  return { ok: true, targets };
}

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

    const scope = parsed.data.scope ?? 'tenant';
    const resolved = resolvePublishTargets(
      request.principal!,
      scope,
      parsed.data.tenant_ids,
    );
    if (!resolved.ok) {
      return reply.status(resolved.status).send({
        message: resolved.message,
        error: resolved.error,
        correlation_id: request.correlationId,
      });
    }

    const documents: Array<Record<string, unknown>> = [];
    let chunkTotal = 0;
    for (const tenantId of resolved.targets) {
      const { doc, chunk_count } = await store.publish({
        tenantId,
        title: parsed.data.title,
        body: parsed.data.body,
        approved: parsed.data.approved,
        expiresAt: parsed.data.expires_at,
        classification: parsed.data.classification,
        visibleToUsers: parsed.data.visible_to_users,
      });
      chunkTotal += chunk_count;
      documents.push({
        id: doc.id,
        tenant_id: doc.tenant_id,
        title: doc.title,
        approved: doc.approved,
        expires_at: doc.expires_at,
        version: doc.version,
        classification: doc.classification,
        visible_to_users: doc.visible_to_users,
        chunk_count,
      });
    }
    metrics.incDomainOp();

    const primary = documents[0]!;
    return reply.status(201).send({
      // Backward-compatible single-tenant shape (first target).
      id: primary.id,
      title: primary.title,
      approved: primary.approved,
      expires_at: primary.expires_at,
      version: primary.version,
      classification: primary.classification,
      visible_to_users: primary.visible_to_users,
      chunk_count: chunkTotal,
      indexed: true,
      backend: store.backend,
      scope,
      tenant_ids: resolved.targets,
      documents,
      correlation_id: request.correlationId,
    });
  }

  /**
   * Ingestão no pipeline do agente (não CRUD de produto).
   *
   * R6 follow-up — publishing had NO role/capability gate at all: any authenticated tenant
   * member could publish/overwrite knowledge base documents via a direct API call. Both
   * aliases share one handler, so the gate is declared on both routes, not inside it.
   */
  app.post('/api/v1/knowledge/documents', { preHandler: requireKnowledgeManage }, publishHandler);
  app.post('/api/v1/knowledge/publish', { preHandler: requireKnowledgeManage }, publishHandler);

  /**
   * Catálogo de documentos indexados do tenant (metadados). RN request: um documento
   * anexado pelo super só aparece para um membro comum se visible_to_users=true — owner/
   * admin/agent (quem gerencia a base) sempre vê tudo.
   */
  app.get('/api/v1/knowledge/documents', async (request) => {
    const limitRaw = Number(
      (request.query as { limit?: string }).limit ?? 50,
    );
    const limit = Number.isFinite(limitRaw) ? limitRaw : 50;
    const onlyVisibleToUsers = !allowsCapability(request.principal, 'knowledge.manage');
    const data = await store.list(request.principal!.tenantId, limit, onlyVisibleToUsers);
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
