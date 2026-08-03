import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { TiStore } from '../db/tiStore.js';
import { DomainError, ticketForbiddenError } from '../domain/errors.js';

function canManageBoards(role: string): boolean {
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

export function registerBoardRoutes(app: FastifyInstance, store: TiStore): void {
  app.get('/api/v1/boards', async (request, reply) => {
    const principal = request.principal!;
    const boards = await store.listBoards(principal.tenantId, 50);
    return reply.send({ data: boards });
  });

  app.post('/api/v1/boards', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(120),
        description: z.string().trim().max(2000).optional().default(''),
        with_default_columns: z.boolean().optional().default(true),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    const board = await store.createBoard({
      tenantId: principal.tenantId,
      userId: principal.userId,
      name: parsed.data.name,
      description: parsed.data.description,
      withDefaultColumns: parsed.data.with_default_columns,
    });
    const columns = await store.listColumns(principal.tenantId, board.id);
    return reply.status(201).send({ board, columns });
  });

  app.get('/api/v1/boards/:boardId', async (request, reply) => {
    const principal = request.principal!;
    const { boardId } = request.params as { boardId: string };
    const board = await store.findBoard(principal.tenantId, boardId);
    if (!board) {
      return reply.status(404).send({ message: 'Board not found.', error: 'NOT_FOUND' });
    }
    const [columns, cards] = await Promise.all([
      store.listColumns(principal.tenantId, boardId),
      store.listCards(principal.tenantId, boardId),
    ]);
    return reply.send({ board, columns, cards });
  });

  app.patch('/api/v1/boards/:boardId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId } = request.params as { boardId: string };
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(120).optional(),
        description: z.string().trim().max(2000).optional(),
      })
      .refine((v) => v.name !== undefined || v.description !== undefined, {
        message: 'At least one of name, description is required.',
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const board = await store.updateBoard(principal.tenantId, boardId, {
        name: parsed.data.name,
        description: parsed.data.description,
      });
      return reply.send(board);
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

  app.delete('/api/v1/boards/:boardId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId } = request.params as { boardId: string };
    const ok = await store.deleteBoard(principal.tenantId, boardId);
    if (!ok) {
      return reply.status(404).send({ message: 'Board not found.', error: 'NOT_FOUND' });
    }
    return reply.status(204).send();
  });

  app.post('/api/v1/boards/:boardId/columns', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId } = request.params as { boardId: string };
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(80),
        position: z.number().int().min(0).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const column = await store.createColumn({
        tenantId: principal.tenantId,
        boardId,
        name: parsed.data.name,
        position: parsed.data.position,
      });
      return reply.status(201).send(column);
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

  app.patch('/api/v1/boards/:boardId/columns/:columnId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId, columnId } = request.params as { boardId: string; columnId: string };
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(80).optional(),
        position: z.number().int().min(0).optional(),
      })
      .refine((v) => v.name !== undefined || v.position !== undefined, {
        message: 'At least one of name, position is required.',
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const column = await store.updateColumn(principal.tenantId, boardId, columnId, {
        name: parsed.data.name,
        position: parsed.data.position,
      });
      return reply.send(column);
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

  app.delete('/api/v1/boards/:boardId/columns/:columnId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId, columnId } = request.params as { boardId: string; columnId: string };
    try {
      const ok = await store.deleteColumn(principal.tenantId, boardId, columnId);
      if (!ok) {
        return reply.status(404).send({ message: 'Column not found.', error: 'NOT_FOUND' });
      }
      return reply.status(204).send();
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

  app.post('/api/v1/boards/:boardId/cards', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId } = request.params as { boardId: string };
    const parsed = z
      .object({
        column_id: z.string().trim().min(1),
        title: z.string().trim().min(1).max(255),
        description: z.string().trim().max(4000).optional().default(''),
        ticket_id: z.string().trim().min(1).nullable().optional().default(null),
        position: z.number().int().min(0).optional(),
        assignee_user_id: z.number().int().positive().nullable().optional(),
        due_at: z.string().datetime().nullable().optional(),
        priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const card = await store.createCard({
        tenantId: principal.tenantId,
        boardId,
        columnId: parsed.data.column_id,
        userId: principal.userId,
        title: parsed.data.title,
        description: parsed.data.description,
        ticketId: parsed.data.ticket_id,
        position: parsed.data.position,
        assigneeUserId: parsed.data.assignee_user_id,
        dueAt: parsed.data.due_at,
        priority: parsed.data.priority,
      });
      return reply.status(201).send(card);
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

  app.patch('/api/v1/boards/:boardId/cards/:cardId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId, cardId } = request.params as { boardId: string; cardId: string };
    const parsed = z
      .object({
        title: z.string().trim().min(1).max(255).optional(),
        description: z.string().trim().max(4000).optional(),
        ticket_id: z.string().trim().min(1).nullable().optional(),
        position: z.number().int().min(0).optional(),
        assignee_user_id: z.number().int().positive().nullable().optional(),
        due_at: z.string().datetime().nullable().optional(),
        priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
      })
      .refine(
        (v) =>
          v.title !== undefined ||
          v.description !== undefined ||
          v.ticket_id !== undefined ||
          v.position !== undefined ||
          v.assignee_user_id !== undefined ||
          v.due_at !== undefined ||
          v.priority !== undefined,
        { message: 'At least one field is required.' },
      )
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const card = await store.updateCard(principal.tenantId, boardId, cardId, {
        title: parsed.data.title,
        description: parsed.data.description,
        ticketId: parsed.data.ticket_id,
        position: parsed.data.position,
        assigneeUserId: parsed.data.assignee_user_id,
        dueAt: parsed.data.due_at,
        priority: parsed.data.priority,
      });
      return reply.send(card);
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

  app.post('/api/v1/boards/:boardId/cards/:cardId/move', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId, cardId } = request.params as { boardId: string; cardId: string };
    const parsed = z
      .object({
        column_id: z.string().trim().min(1),
        position: z.number().int().min(0).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }
    try {
      const card = await store.moveCard({
        tenantId: principal.tenantId,
        boardId,
        cardId,
        columnId: parsed.data.column_id,
        position: parsed.data.position,
      });
      return reply.send(card);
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

  app.delete('/api/v1/boards/:boardId/cards/:cardId', async (request, reply) => {
    const principal = request.principal!;
    if (!canManageBoards(principal.role)) {
      const e = ticketForbiddenError();
      return reply.status(e.statusCode).send({ message: e.message, error: e.code });
    }
    const { boardId, cardId } = request.params as { boardId: string; cardId: string };
    const ok = await store.deleteCard(principal.tenantId, boardId, cardId);
    if (!ok) {
      return reply.status(404).send({ message: 'Card not found.', error: 'NOT_FOUND' });
    }
    return reply.status(204).send();
  });
}
