export type TicketStatus = 'open' | 'sla_breached' | 'closed';

export type TicketRow = {
  id: string;
  tenant_id: string;
  created_by: number;
  subject: string;
  status: TicketStatus;
  sla_due_at: string | null;
  sla_breached_at: string | null;
  created_at: string;
  updated_at: string;
};
