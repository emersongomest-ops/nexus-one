import { classifySlaPhase } from '../domain/slaClock.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketDashboard } from '../db/types.js';
import type { EvaluateFirstResponseSlaAction } from './evaluateFirstResponseSla.js';

/** RN-TI-004: aggregate ticket SLA dashboard after evaluate. */
export class GetTicketDashboardAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly evaluate: EvaluateFirstResponseSlaAction,
    private readonly atRiskMs: number,
  ) {}

  async execute(tenantId: string, correlationId: string): Promise<TicketDashboard> {
    await this.evaluate.execute(tenantId, correlationId);
    const rows = await this.tickets.listByTenant(tenantId, 500);
    const now = Date.now();

    const dash: TicketDashboard = {
      open: 0,
      awaiting_first_response: 0,
      at_risk: 0,
      breached: 0,
      gmud: 0,
      closed: 0,
    };

    for (const ticket of rows) {
      if (ticket.status === 'closed') {
        dash.closed += 1;
        continue;
      }
      if (ticket.status === 'sla_breached') {
        dash.breached += 1;
        continue;
      }
      if (ticket.status === 'gmud') {
        dash.gmud += 1;
        continue;
      }
      if (ticket.status === 'open') {
        dash.open += 1;
        const phase = classifySlaPhase(ticket, now, this.atRiskMs);
        if (phase === 'at_risk') {
          dash.at_risk += 1;
          dash.awaiting_first_response += 1;
        } else if (phase === 'awaiting' || phase === 'ok') {
          if (!ticket.first_response_at) {
            dash.awaiting_first_response += 1;
          }
        } else if (phase === 'breached') {
          dash.breached += 1;
        }
      }
    }

    return dash;
  }
}
