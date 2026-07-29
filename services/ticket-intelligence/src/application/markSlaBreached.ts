import type { DomainEvents } from '../observability/events.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketRow } from '../db/types.js';
import { ticketClosedError, ticketNotFoundError } from '../domain/errors.js';

/** RN-TI-001: marking breach always dispatches ticket.sla_breached. */
export class MarkTicketSlaBreachedAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly events: DomainEvents,
  ) {}

  async execute(tenantId: string, ticketId: string, correlationId: string): Promise<TicketRow> {
    const ticket = await this.tickets.findForTenant(tenantId, ticketId);
    if (!ticket) {
      throw ticketNotFoundError();
    }

    if (ticket.status === 'closed') {
      throw ticketClosedError();
    }

    if (ticket.status === 'sla_breached') {
      return ticket;
    }

    const now = new Date().toISOString();
    const updated = await this.tickets.updateStatus(ticket.id, 'sla_breached', now);
    this.events.ticketSlaBreached(updated, correlationId);
    return updated;
  }
}
