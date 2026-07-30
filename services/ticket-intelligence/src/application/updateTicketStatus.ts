import type { TicketStore } from '../db/ticketStore.js';
import type { TicketRow, TicketStatus } from '../db/types.js';
import { ticketNotFoundError } from '../domain/errors.js';

/** Update ticket lifecycle status (open | sla_breached | closed). */
export class UpdateTicketStatusAction {
  constructor(private readonly tickets: TicketStore) {}

  async execute(
    tenantId: string,
    ticketId: string,
    status: TicketStatus,
  ): Promise<TicketRow> {
    const ticket = await this.tickets.findForTenant(tenantId, ticketId);
    if (!ticket) {
      throw ticketNotFoundError();
    }

    if (ticket.status === status) {
      return ticket;
    }

    const slaBreachedAt =
      status === 'sla_breached'
        ? (ticket.sla_breached_at ?? new Date().toISOString())
        : status === 'open'
          ? null
          : ticket.sla_breached_at;

    return this.tickets.updateStatus(ticketId, status, slaBreachedAt);
  }
}
