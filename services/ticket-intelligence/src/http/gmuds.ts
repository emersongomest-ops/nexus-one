import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { TiStore } from '../db/tiStore.js';
import { DomainError, ticketForbiddenError } from '../domain/errors.js';

function canManageGmud(role: string): boolean {
  return role === 'owner' || role === 'admin' || role === 'agent';
}

function mapStoreError(err: unknown): DomainError | null {
  const e = err as Error & { statusCode?: number; code?: string };
  if (e.statusCode === 404) {
    return new DomainError(e.message, e.code ?? 'NOT_FOUND', 404);
  }
  if (e.statusCode === 422) {
    return new DomainError(e.message, e.code ?? 'VALIDATION_ERROR', 422);
  }
  return null;
}

const idListSchema = z.array(z.string().trim().min(1).max(64)).max(50).optional();
const userIdListSchema = z.array(z.number().int().positive()).max(50).optional();

const planningSchema = z
  .object({
    scheduled_at: z.string().trim().max(64).nullable().optional(),
    rollback_plan: z.string().trim().max(4000).nullable().optional(),
    risk_level: z.string().trim().max(64).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
  })
  .passthrough()
  .optional();

const createBodySchema = z.object({
  requesting_area: z.string().trim().min(1).max(120),
  description: z.string().trim().max(8000).optional().default(''),
  approver_user_ids: z.array(z.number().int().positive()).min(1).max(50),
  impl_team_ids: idListSchema.default([]),
  impl_user_ids: userIdListSchema.default([]),
  linked_ticket_ids: idListSchema.default([]),
  linked_card_ids: idListSchema.default([]),
  planning: planningSchema.default({}),
});

const patchBodySchema = z
  .object({
    requesting_area: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(8000).optional(),
    approver_user_ids: z.array(z.number().int().positive()).min(1).max(50).optional(),
    impl_team_ids: idListSchema,
    impl_user_ids: userIdListSchema,
    linked_ticket_ids: idListSchema,
    linked_card_ids: idListSchema,
    planning: planningSchema,
  })
  .refine(
    (v) =>
      v.requesting_area !== undefined ||
      v.description !== undefined ||
      v.approver_user_ids !== undefined ||
      v.impl_team_ids !== undefined ||
      v.impl_user_ids !== undefined ||
      v.linked_ticket_ids !== undefined ||
      v.linked_card_ids !== undefined ||
      v.planning !== undefined,
    { message: 'At least one field is required.' },
  );

export function registerGmudRoutes(app: FastifyInstance, store: TiStore): void {
  app.get('/api/v1/gmuds', async (request, reply) => {
    const principal = request.principal!;
    const rows = await store.listGmuds(principal.tenantId, 100);
    return reply.send({ data: rows });
  });

  app.post('/api/v1/gmuds', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageGmud(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const parsed = createBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const gmud = await store.createGmud({
        tenantId: principal.tenantId,
        userId: principal.userId,
        requestingArea: parsed.data.requesting_area,
        description: parsed.data.description,
        approverUserIds: parsed.data.approver_user_ids,
        implTeamIds: parsed.data.impl_team_ids,
        implUserIds: parsed.data.impl_user_ids,
        linkedTicketIds: parsed.data.linked_ticket_ids,
        linkedCardIds: parsed.data.linked_card_ids,
        planning: parsed.data.planning,
      });
      return reply.status(201).send(gmud);
    } catch (err) {
      const mapped = mapStoreError(err);
      if (mapped) {
        return reply.status(mapped.statusCode).send({
          message: mapped.message,
          error: mapped.code,
        });
      }
      throw err;
    }
  });

  app.get('/api/v1/gmuds/:gmudId', async (request, reply) => {
    const principal = request.principal!;
    const { gmudId } = request.params as { gmudId: string };
    const gmud = await store.findGmud(principal.tenantId, gmudId);
    if (!gmud) {
      return reply.status(404).send({ message: 'GMUD not found.', error: 'NOT_FOUND' });
    }
    return reply.send(gmud);
  });

  app.patch('/api/v1/gmuds/:gmudId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageGmud(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { gmudId } = request.params as { gmudId: string };
    const parsed = patchBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const gmud = await store.updateGmud(principal.tenantId, gmudId, {
        requestingArea: parsed.data.requesting_area,
        description: parsed.data.description,
        approverUserIds: parsed.data.approver_user_ids,
        implTeamIds: parsed.data.impl_team_ids,
        implUserIds: parsed.data.impl_user_ids,
        linkedTicketIds: parsed.data.linked_ticket_ids,
        linkedCardIds: parsed.data.linked_card_ids,
        planning: parsed.data.planning,
      });
      return reply.send(gmud);
    } catch (err) {
      const mapped = mapStoreError(err);
      if (mapped) {
        return reply.status(mapped.statusCode).send({
          message: mapped.message,
          error: mapped.code,
        });
      }
      throw err;
    }
  });

  app.post('/api/v1/gmuds/:gmudId/approve', async (request, reply) => {
    const principal = request.principal!;
    const { gmudId } = request.params as { gmudId: string };
    try {
      const gmud = await store.approveGmud(
        principal.tenantId,
        gmudId,
        principal.userId,
      );
      return reply.send(gmud);
    } catch (err) {
      const mapped = mapStoreError(err);
      if (mapped) {
        return reply.status(mapped.statusCode).send({
          message: mapped.message,
          error: mapped.code,
        });
      }
      throw err;
    }
  });

  app.post('/api/v1/gmuds/:gmudId/advance', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageGmud(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { gmudId } = request.params as { gmudId: string };
    try {
      const gmud = await store.advanceGmud(principal.tenantId, gmudId);
      return reply.send(gmud);
    } catch (err) {
      const mapped = mapStoreError(err);
      if (mapped) {
        return reply.status(mapped.statusCode).send({
          message: mapped.message,
          error: mapped.code,
        });
      }
      throw err;
    }
  });

  app.post('/api/v1/gmuds/:gmudId/cancel', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageGmud(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { gmudId } = request.params as { gmudId: string };
    try {
      const gmud = await store.cancelGmud(principal.tenantId, gmudId);
      return reply.send(gmud);
    } catch (err) {
      const mapped = mapStoreError(err);
      if (mapped) {
        return reply.status(mapped.statusCode).send({
          message: mapped.message,
          error: mapped.code,
        });
      }
      throw err;
    }
  });
}
