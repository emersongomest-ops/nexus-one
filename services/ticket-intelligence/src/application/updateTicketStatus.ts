import type { TicketStore } from '../db/ticketStore.js';
import type { TicketPriority, TicketRow, TicketStatus } from '../db/types.js';
import { ticketNotFoundError } from '../domain/errors.js';

/** Patch ticket status / priority / assignee. */
export class UpdateTicketStatusAction {
  constructor(private readonly tickets: TicketStore) {}

  async execute(
    tenantId: string,
    ticketId: string,
    patch: {
      status?: TicketStatus;
      priority?: TicketPriority;
      assigneeUserId?: number | null;
    },
  ): Promise<TicketRow> {
    const ticket = await this.tickets.findForTenant(tenantId, ticketId);
    if (!ticket) {
      throw ticketNotFoundError();
    }

    const fields: {
      status?: TicketStatus;
      slaBreachedAt?: string | null;
      priority?: TicketPriority;
      assigneeUserId?: number | null;
    } = {};

    if (patch.status !== undefined && patch.status !== ticket.status) {
      fields.status = patch.status;
      fields.slaBreachedAt =
        patch.status === 'sla_breached'
          ? (ticket.sla_breached_at ?? new Date().toISOString())
          : patch.status === 'open'
            ? null
            : ticket.sla_breached_at;
    }

    if (patch.priority !== undefined) {
      fields.priority = patch.priority;
    }
    if (patch.assigneeUserId !== undefined) {
      fields.assigneeUserId = patch.assigneeUserId;
    }

    if (
      fields.status === undefined &&
      fields.priority === undefined &&
      fields.assigneeUserId === undefined
    ) {
      return ticket;
    }

    return this.tickets.updateFields(ticketId, fields);
  }
}
