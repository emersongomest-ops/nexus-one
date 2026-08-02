import type { DomainEvents } from '../observability/events.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketRow } from '../db/types.js';

/** RN-TI-003: auto-breach open tickets past first-response due. */
export class EvaluateFirstResponseSlaAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly events: DomainEvents,
  ) {}

  async execute(tenantId: string, correlationId: string): Promise<TicketRow[]> {
    const now = new Date().toISOString();
    const overdue = await this.tickets.listOverdueFirstResponse(tenantId, now);
    const breached: TicketRow[] = [];

    for (const ticket of overdue) {
      if (ticket.status === 'closed' || ticket.status === 'sla_breached') {
        continue;
      }
      const updated = await this.tickets.updateStatus(ticket.id, 'sla_breached', now);
      this.events.ticketSlaBreached(updated, correlationId);
      breached.push(updated);
    }

    return breached;
  }
}
