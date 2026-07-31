export type TicketStatus = 'open' | 'sla_breached' | 'closed';

export type TicketTheme =
  | 'general'
  | 'billing'
  | 'technical'
  | 'onboarding'
  | 'other';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export type TicketRow = {
  id: string;
  tenant_id: string;
  created_by: number;
  subject: string;
  description: string;
  theme: TicketTheme;
  status: TicketStatus;
  priority: TicketPriority;
  assignee_user_id: number | null;
  sla_due_at: string | null;
  sla_breached_at: string | null;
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
