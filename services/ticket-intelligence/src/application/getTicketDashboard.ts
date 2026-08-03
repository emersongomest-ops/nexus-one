import { classifySlaPhase } from '../domain/slaClock.js';
import type { GmudStore } from '../db/gmudStore.js';
import type { TicketStore } from '../db/ticketStore.js';
import type { TicketDashboard } from '../db/types.js';
import type { EvaluateFirstResponseSlaAction } from './evaluateFirstResponseSla.js';

/** RN-TI-004 + ADR-NX-043: SLA counts + active GMUD entities (not ticket.status=gmud). */
export class GetTicketDashboardAction {
  constructor(
    private readonly tickets: TicketStore,
    private readonly evaluate: EvaluateFirstResponseSlaAction,
    private readonly atRiskMs: number,
    private readonly gmuds?: Pick<GmudStore, 'listGmuds'>,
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

    if (this.gmuds) {
      const gmudRows = await this.gmuds.listGmuds(tenantId, 500);
      dash.gmud = gmudRows.filter(
        (g) => g.stage !== 'encerrada' && g.stage !== 'cancelada',
      ).length;
    }

    for (const ticket of rows) {
      if (ticket.status === 'closed') {
        dash.closed += 1;
        continue;
      }
      if (ticket.status === 'sla_breached') {
        dash.breached += 1;
        continue;
      }
      // Legacy ticket.status=gmud no longer feeds dash.gmud (ADR-NX-043).
      if (ticket.status === 'gmud') {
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
