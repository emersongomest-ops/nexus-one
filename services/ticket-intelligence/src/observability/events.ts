import { EventEmitter } from 'node:events';
import type { Logger } from 'pino';
import type { MetricsRegistry } from './metrics.js';
import type { TicketRow } from '../db/types.js';

export type SlaBreachPayload = {
  event: 'ticket.sla_breached';
  ticket_id: string;
  tenant_id: string;
  status: string;
  correlation_id: string;
  rooms: string[];
};

export type TicketOpenedPayload = {
  event: 'ticket.opened';
  ticket_id: string;
  tenant_id: string;
  subject: string;
  team: string | null;
  area: string | null;
  correlation_id: string;
};

export type CoreBroadcastNotifier = (payload: SlaBreachPayload) => Promise<void>;
export type CoreTicketOpenedNotifier = (payload: TicketOpenedPayload) => Promise<void>;

/** RN-TI-001: SLA breach always emits domain event (in-process + optional Core Reverb bridge). */
export class DomainEvents {
  readonly bus = new EventEmitter();

  constructor(
    private readonly logger: Logger,
    private readonly metrics: MetricsRegistry,
    private readonly notifyCore: CoreBroadcastNotifier = async () => undefined,
    private readonly notifyCoreTicketOpened: CoreTicketOpenedNotifier = async () => undefined,
  ) {}

  ticketSlaBreached(ticket: TicketRow, correlationId: string): void {
    const payload: SlaBreachPayload = {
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
    void this.notifyCore(payload).catch((err: unknown) => {
      this.logger.error({ err, ...payload }, 'core sla broadcast failed');
    });
  }

  /**
   * RN request: "sempre que um chamado for aberto, todos que têm a mesma área devem ser
   * notificados". Best-effort — a Core/Reverb hiccup must never fail ticket creation itself.
   */
  ticketOpened(ticket: TicketRow, correlationId: string): void {
    const payload: TicketOpenedPayload = {
      event: 'ticket.opened',
      ticket_id: ticket.id,
      tenant_id: ticket.tenant_id,
      subject: ticket.subject,
      team: ticket.team,
      area: ticket.area,
      correlation_id: correlationId,
    };

    this.logger.info(payload, 'ticket.opened');
    this.bus.emit('ticket.opened', payload);
    void this.notifyCoreTicketOpened(payload).catch((err: unknown) => {
      this.logger.error({ err, ...payload }, 'core ticket-opened broadcast failed');
    });
  }
}

export function createCoreSlaNotifier(options: {
  coreBroadcastUrl: string | null;
  internalToken: string | null;
  fetchImpl?: typeof fetch;
}): CoreBroadcastNotifier {
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (payload) => {
    if (!options.coreBroadcastUrl || !options.internalToken) {
      return;
    }
    const url = new URL(
      '/api/v1/internal/tickets/sla-breached',
      options.coreBroadcastUrl,
    );
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Nexus-Internal-Token': options.internalToken,
        'X-Correlation-Id': payload.correlation_id,
      },
      body: JSON.stringify({
        tenant_id: payload.tenant_id,
        ticket_id: payload.ticket_id,
        status: 'sla_breached',
        correlation_id: payload.correlation_id,
      }),
    });
    if (!res.ok) {
      throw new Error(`Core SLA broadcast failed (${res.status})`);
    }
  };
}

/** Same fire-and-forget bridge as SLA breach, for "ticket opened → notify the team room". */
export function createCoreTicketOpenedNotifier(options: {
  coreBroadcastUrl: string | null;
  internalToken: string | null;
  fetchImpl?: typeof fetch;
}): CoreTicketOpenedNotifier {
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (payload) => {
    if (!options.coreBroadcastUrl || !options.internalToken) {
      return;
    }
    const url = new URL(
      '/api/v1/internal/tickets/opened',
      options.coreBroadcastUrl,
    );
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Nexus-Internal-Token': options.internalToken,
        'X-Correlation-Id': payload.correlation_id,
      },
      body: JSON.stringify({
        tenant_id: payload.tenant_id,
        ticket_id: payload.ticket_id,
        subject: payload.subject,
        team: payload.team,
        area: payload.area,
        correlation_id: payload.correlation_id,
      }),
    });
    if (!res.ok) {
      throw new Error(`Core ticket-opened broadcast failed (${res.status})`);
    }
  };
}
