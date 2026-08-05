import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireCapability } from '@nexus-one/satellite-kit';
import type { CreateTicketAction } from '../application/createTicket.js';
import type { EvaluateFirstResponseSlaAction } from '../application/evaluateFirstResponseSla.js';
import type { GetTicketDashboardAction } from '../application/getTicketDashboard.js';
import type { MarkTicketSlaBreachedAction } from '../application/markSlaBreached.js';
import type { ReplyToTicketAction } from '../application/replyToTicket.js';
import type { UpdateTicketStatusAction } from '../application/updateTicketStatus.js';
import { classifySlaPhase } from '../domain/slaClock.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketMessage, TicketRow } from '../db/types.js';
import { DomainError, ticketForbiddenError } from '../domain/errors.js';

/**
 * Security review finding (P1): create/patch/reply/sla-breach all accepted an authenticated
 * principal with no role check — any tenant member could reassign, reprioritize, or close
 * any ticket by calling the API directly (the UI's own restrictions are not a security
 * control). Opening and replying stay open to any tenant member (that is the point of a
 * ticket system), but changing ticket state/ownership or declaring an SLA breach is
 * restricted server-side to staff roles.
 *
 * B3 R5-01 — the role ceiling is necessary but not sufficient: when the actor's membership
 * carries a permission_profile, it must also list `tickets.manage`. The composition itself
 * lives in satellite-kit's `requireCapability` so tickets/boards/GMUD cannot drift apart.
 */
const requireTicketsManage = requireCapability('tickets.manage', {
  message: ticketForbiddenError().message,
  code: ticketForbiddenError().code,
});

function serializeTicket(ticket: TicketRow, atRiskMs: number) {
  return {
    id: ticket.id,
    number:
      ticket.number && ticket.number.length > 0
        ? ticket.number
        : `#${ticket.id.slice(-8).toUpperCase()}`,
    tenant_id: ticket.tenant_id,
    subject: ticket.subject,
    description: ticket.description,
    theme: ticket.theme,
    status: ticket.status,
    priority: ticket.priority,
    assignee_user_id: ticket.assignee_user_id,
    team: ticket.team,
    area: ticket.area,
    created_by: ticket.created_by,
    sla_due_at: ticket.sla_due_at,
    sla_breached_at: ticket.sla_breached_at,
    first_response_at: ticket.first_response_at,
    sla_phase: classifySlaPhase(ticket, Date.now(), atRiskMs),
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

const labelSchema = z
  .string()
  .trim()
  .max(64)
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v === null || v === '' ? null : v));

const createBodySchema = z.object({
  subject: z.string().trim().min(1).max(255),
  description: z.string().trim().max(4000).optional().default(''),
  theme: themeSchema.optional().default('general'),
  priority: prioritySchema.optional().default('normal'),
  assignee_user_id: z.number().int().positive().nullable().optional().default(null),
  team: labelSchema,
  area: labelSchema,
});

const replyBodySchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

/** `gmud` status kept for back-compat (ADR-NX-014); prefer GMUD entity (ADR-NX-043). */
const patchBodySchema = z
  .object({
    status: z.enum(['open', 'gmud', 'sla_breached', 'closed']).optional(),
    priority: prioritySchema.optional(),
    assignee_user_id: z.number().int().positive().nullable().optional(),
    team: labelSchema,
    area: labelSchema,
  })
  .refine(
    (v) =>
      v.status !== undefined ||
      v.priority !== undefined ||
      v.assignee_user_id !== undefined ||
      v.team !== undefined ||
      v.area !== undefined,
    {
      message:
        'At least one of status, priority, assignee_user_id, team, area is required.',
    },
  );

export type TicketRoutesDeps = {
  tickets: TicketStore;
  createTicket: CreateTicketAction;
  markSlaBreached: MarkTicketSlaBreachedAction;
  updateStatus: UpdateTicketStatusAction;
  replyToTicket: ReplyToTicketAction;
  evaluateSla: EvaluateFirstResponseSlaAction;
  dashboard: GetTicketDashboardAction;
  atRiskMs: number;
};

export function registerTicketRoutes(app: FastifyInstance, deps: TicketRoutesDeps): void {
  const ser = (t: TicketRow) => serializeTicket(t, deps.atRiskMs);

  app.get('/api/v1/tickets/dashboard', async (request, reply) => {
    const principal = request.principal!;
    const dash = await deps.dashboard.execute(principal.tenantId, request.correlationId);
    return reply.send(dash);
  });

  app.get('/api/v1/tickets', async (request, reply) => {
    const principal = request.principal!;
    await deps.evaluateSla.execute(principal.tenantId, request.correlationId);
    const rows = await deps.tickets.listByTenant(principal.tenantId, 100);
    return reply.send({ data: rows.map(ser) });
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
      parsed.data.team ?? null,
      parsed.data.area ?? null,
      request.correlationId,
    );

    return reply.status(201).send(ser(ticket));
  });

  app.get('/api/v1/tickets/:ticketId', async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };
    await deps.evaluateSla.execute(principal.tenantId, request.correlationId);
    const ticket = await deps.tickets.findForTenant(principal.tenantId, ticketId);
    if (!ticket) {
      return reply.status(404).send({
        message: 'Ticket not found.',
        error: 'NOT_FOUND',
      });
    }
    const messages = await deps.tickets.listMessages(principal.tenantId, ticketId);
    return reply.send({
      ticket: ser(ticket),
      messages: messages.map(serializeMessage),
    });
  });

  app.patch('/api/v1/tickets/:ticketId', { preHandler: requireTicketsManage }, async (request, reply) => {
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
        team: parsed.data.team,
        area: parsed.data.area,
      });
      return reply.send(ser(ticket));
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
      const { message } = await deps.replyToTicket.execute({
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

  app.post('/api/v1/tickets/:ticketId/sla-breach', { preHandler: requireTicketsManage }, async (request, reply) => {
    const principal = request.principal!;
    const { ticketId } = request.params as { ticketId: string };

    try {
      const ticket = await deps.markSlaBreached.execute(
        principal.tenantId,
        ticketId,
        request.correlationId,
      );
      return reply.send(ser(ticket));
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
