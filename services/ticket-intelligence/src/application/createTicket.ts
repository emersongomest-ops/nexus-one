import type { MetricsRegistry } from '../observability/metrics.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketPriority, TicketRow, TicketTheme } from '../db/types.js';

export class CreateTicketAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly metrics: MetricsRegistry,
    private readonly slaFirstResponseHours: number,
  ) {}

  async execute(
    tenantId: string,
    userId: number,
    subject: string,
    description: string,
    theme: TicketTheme,
    priority: TicketPriority = 'normal',
    assigneeUserId: number | null = null,
  ): Promise<TicketRow> {
    const due = new Date(
      Date.now() + this.slaFirstResponseHours * 60 * 60 * 1000,
    ).toISOString();
    const ticket = await this.tickets.create({
      tenantId,
      userId,
      subject: subject.trim(),
      description: description.trim(),
      theme,
      priority,
      assigneeUserId,
      slaDueAt: due,
    });
    this.metrics.incTicketCreated();
    return ticket;
  }
}
