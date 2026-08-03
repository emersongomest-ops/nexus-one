export type TicketStatus = 'open' | 'gmud' | 'sla_breached' | 'closed';

export type TicketTheme =
  | 'general'
  | 'billing'
  | 'technical'
  | 'onboarding'
  | 'other';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

/** Product SLA phase for 1st response (ADR-NX-013). */
export type SlaPhase = 'met' | 'ok' | 'at_risk' | 'breached' | 'awaiting';

export type TicketRow = {
  id: string;
  tenant_id: string;
  /** Persistent display number TK-YYYY-NNNN (ADR-NX-043). */
  number: string;
  created_by: number;
  subject: string;
  description: string;
  theme: TicketTheme;
  status: TicketStatus;
  priority: TicketPriority;
  assignee_user_id: number | null;
  team: string | null;
  area: string | null;
  sla_due_at: string | null;
  sla_breached_at: string | null;
  first_response_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TicketMessage = {
  id: string;
  ticket_id: string;
  tenant_id: string;
  author_id: number;
  body: string;
  created_at: string;
};

export type TicketDashboard = {
  open: number;
  awaiting_first_response: number;
  at_risk: number;
  breached: number;
  gmud: number;
  closed: number;
};
