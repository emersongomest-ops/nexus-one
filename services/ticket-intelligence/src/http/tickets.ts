import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CreateTicketAction } from '../application/createTicket.js';
import type { MarkTicketSlaBreachedAction } from '../application/markSlaBreached.js';
import type { UpdateTicketStatusAction } from '../application/updateTicketStatus.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketMessage, TicketRow } from '../db/types.js';
import { DomainError } from '../domain/errors.js';

function serializeTicket(ticket: TicketRow) {
  return {
    id: ticket.id,
    number: `#${ticket.id.slice(-8).toUpperCase()}`,
    tenant_id: ticket.tenant_id,
    subject: ticket.subject,
    description: ticket.description,
    theme: ticket.theme,
    status: ticket.status,
    priority: ticket.priority,
    assignee_user_id: ticket.assignee_user_id,
    created_by: ticket.created_by,
    sla_due_at: ticket.sla_due_at,
    sla_breached_at: ticket.sla_breached_at,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
  };
}

function serializeMessage(msg: TicketMessage) {
  return {
    id: msg.id,
    ticket_id: msg.ticket_id,
    tenant_id: msg.tenant_id,
    author_id: msg.author_id,
    body: msg.body,
    created_at: msg.created_at,
  };
}

const themeSchema = z.enum(['general', 'billing', 'technical', 'onboarding', 'other']);
const prioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);

const createBodySchema = z.object({
  subject: z.string().trim().min(1).max(255),
  description: z.string().trim().max(4000).optional().default(''),
  theme: themeSchema.optional().default('general'),
  priority: prioritySchema.optional().default('normal'),
  assignee_user_id: z.number().int().positive().nullable().optional().default(null),
});

const replyBodySchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

const patchBodySchema = z
  .object({
    status: z.enum(['open', 'sla_breached', 'closed']).optional(),
    priority: prioritySchema.optional(),
    assignee_user_id: z.number().int().positive().nullable().optional(),
  })
  .refine(
    (v) =>
      v.status !== undefined ||
      v.priority !== undefined ||
      v.assignee_user_id !== undefined,
    { message: 'At least one of status, priority, assignee_user_id is required.' },
  );

export type TicketRoutesDeps = {
  tickets: TicketStore;
  createTicket: CreateTicketAction;
  markSlaBreached: MarkTicketSlaBreachedAction;
  updateStatus: UpdateTicketStatusAction;
};

export function registerTicketRoutes(app: FastifyInstance, deps: TicketRoutesDeps): void {
  app.get('/api/v1/tickets', async (request, reply) => {
    const principal = request.principal!;
    const rows = await deps.tickets.listByTenant(principal.tenantId, 100);
    return reply.send({ data: rows.map(serializeTicket) });
  });

  app.post('/api/v1/tickets', async (request, reply) => {
    const principal = request.principal!;
    const parsed = createBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const ticket = await deps.createTicket.execute(
      principal.tenantId,
      principal.userId,
      parsed.data.subject,
      parsed.data.description,
      parsed.data.theme,
      parsed.data.priority,
      parsed.data.assignee_user_id,
    );

    return reply.status(201).send(serializeTicket(ticket));
  });

  app.get('/api/v1/tickets/:ticketId', async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };
    const ticket = await deps.tickets.findForTenant(principal.tenantId, ticketId);
    if (!ticket) {
      return reply.status(404).send({
        message: 'Ticket not found.',
        error: 'NOT_FOUND',
      });
    }
    const messages = await deps.tickets.listMessages(principal.tenantId, ticketId);
    return reply.send({
      ticket: serializeTicket(ticket),
      messages: messages.map(serializeMessage),
    });
  });

  app.patch('/api/v1/tickets/:ticketId', async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };
    const parsed = patchBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    try {
      const ticket = await deps.updateStatus.execute(principal.tenantId, ticketId, {
        status: parsed.data.status,
        priority: parsed.data.priority,
        assigneeUserId: parsed.data.assignee_user_id,
      });
      return reply.send(serializeTicket(ticket));
    } catch (err) {
      if (err instanceof DomainError) {
        return reply.status(err.statusCode).send({
          message: err.message,
          error: err.code,
        });
      }
      throw err;
    }
  });

  app.post('/api/v1/tickets/:ticketId/replies', async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };
    const parsed = replyBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Validation failed.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    try {
      const message = await deps.tickets.addMessage({
        tenantId: principal.tenantId,
        ticketId,
        authorId: principal.userId,
        body: parsed.data.body,
      });
      return reply.status(201).send(serializeMessage(message));
    } catch (err) {
      const e = err as Error & { statusCode?: number; code?: string };
      if (e.statusCode === 404) {
        return reply.status(404).send({
          message: e.message,
          error: e.code ?? 'NOT_FOUND',
        });
      }
      throw err;
    }
  });

  app.post('/api/v1/tickets/:ticketId/sla-breach', async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };

    try {
      const ticket = await deps.markSlaBreached.execute(
        principal.tenantId,
        ticketId,
        request.correlationId,
      );
      return reply.send(serializeTicket(ticket));
    } catch (err) {
      if (err instanceof DomainError) {
        return reply.status(err.statusCode).send({
          message: err.message,
          error: err.code,
        });
      }
      throw err;
    }
  });
}
