import type { MetricsRegistry } from '../observability/metrics.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketRow } from '../db/types.js';

const SLA_HOURS = 4;

export class CreateTicketAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly metrics: MetricsRegistry,
  ) {}

  async execute(tenantId: string, userId: number, subject: string): Promise<TicketRow> {
    const due = new Date(Date.now() + SLA_HOURS * 60 * 60 * 1000).toISOString();
    const ticket = await this.tickets.create({
      tenantId,
      userId,
      subject: subject.trim(),
      slaDueAt: due,
    });
    this.metrics.incTicketCreated();
    return ticket;
  }
}
