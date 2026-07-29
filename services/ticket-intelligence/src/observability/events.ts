import { EventEmitter } from 'node:events';
import type { Logger } from 'pino';
import type { MetricsRegistry } from './metrics.js';
import type { TicketRow } from '../db/types.js';

/** RN-TI-001: SLA breach always emits domain event (in-process + log). */
export class DomainEvents {
  readonly bus = new EventEmitter();

  constructor(
    private readonly logger: Logger,
    private readonly metrics: MetricsRegistry,
  ) {}

  ticketSlaBreached(ticket: TicketRow, correlationId: string): void {
    const payload = {
      event: 'ticket.sla_breached',
      ticket_id: ticket.id,
      tenant_id: ticket.tenant_id,
      status: ticket.status,
      correlation_id: correlationId,
      rooms: [
        `tenant.${ticket.tenant_id}.ticket.${ticket.id}`,
        `tenant.${ticket.tenant_id}.ops`,
      ],
    };

    this.metrics.incTicketSlaBreached();
    this.logger.warn(payload, 'ticket.sla_breached');
    this.bus.emit('ticket.sla_breached', payload);
  }
}
