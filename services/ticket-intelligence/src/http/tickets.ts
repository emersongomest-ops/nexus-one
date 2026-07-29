import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CreateTicketAction } from '../application/createTicket.js';
import type { MarkTicketSlaBreachedAction } from '../application/markSlaBreached.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketRow } from '../db/types.js';
import { DomainError } from '../domain/errors.js';

function serializeTicket(ticket: TicketRow) {
  return {
    id: ticket.id,
    tenant_id: ticket.tenant_id,
    subject: ticket.subject,
    status: ticket.status,
    created_by: ticket.created_by,
    sla_due_at: ticket.sla_due_at,
    sla_breached_at: ticket.sla_breached_at,
  };
}

const createBodySchema = z.object({
  subject: z.string().trim().min(1).max(255),
});

export type TicketRoutesDeps = {
  tickets: TicketStore;
  createTicket: CreateTicketAction;
  markSlaBreached: MarkTicketSlaBreachedAction;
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
    );

    return reply.status(201).send(serializeTicket(ticket));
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
