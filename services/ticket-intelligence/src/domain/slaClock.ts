import type { SlaPhase, TicketRow } from '../db/types.js';

export function classifySlaPhase(
  ticket: TicketRow,
  nowMs: number,
  atRiskMs: number,
): SlaPhase {
  if (ticket.status === 'sla_breached' || ticket.sla_breached_at) {
    return 'breached';
  }
  if (ticket.first_response_at) {
    return 'met';
  }
  if (ticket.status === 'closed') {
    return 'ok';
  }
  if (!ticket.sla_due_at) {
    return 'awaiting';
  }
  const due = Date.parse(ticket.sla_due_at);
  if (Number.isNaN(due)) {
    return 'awaiting';
  }
  if (due <= nowMs) {
    return 'breached';
  }
  if (due - nowMs <= atRiskMs) {
    return 'at_risk';
  }
  return 'awaiting';
}
