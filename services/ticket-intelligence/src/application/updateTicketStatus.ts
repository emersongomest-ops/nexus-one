import type { TicketStore } from '../db/ticketStore.js';
import type { TicketPriority, TicketRow, TicketStatus } from '../db/types.js';
import { ticketNotFoundError } from '../domain/errors.js';

function normalizeLabel(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim().slice(0, 64);
  return trimmed === '' ? null : trimmed;
}

/** Patch ticket status / priority / assignee / team / area. */
export class UpdateTicketStatusAction {
  constructor(private readonly tickets: TicketStore) {}

  async execute(
    tenantId: string,
    ticketId: string,
    patch: {
      status?: TicketStatus;
      priority?: TicketPriority;
      assigneeUserId?: number | null;
      team?: string | null;
      area?: string | null;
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
      team?: string | null;
      area?: string | null;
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
    if (patch.team !== undefined) {
      fields.team = normalizeLabel(patch.team);
    }
    if (patch.area !== undefined) {
      fields.area = normalizeLabel(patch.area);
    }

    if (
      fields.status === undefined &&
      fields.priority === undefined &&
      fields.assigneeUserId === undefined &&
      fields.team === undefined &&
      fields.area === undefined
    ) {
      return ticket;
    }

    return this.tickets.updateFields(ticketId, fields);
  }
}
