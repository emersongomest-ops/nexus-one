/** Work Kanban (boards/columns/cards) — distinct from ticket statuses (ADR-NX-043). */

export type BoardRow = {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  created_by: number;
  created_at: string;
  updated_at: string;
};

export type BoardColumnRow = {
  id: string;
  board_id: string;
  tenant_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string;
};

export type BoardCardRow = {
  id: string;
  board_id: string;
  column_id: string;
  tenant_id: string;
  number: string;
  title: string;
  description: string;
  position: number;
  ticket_id: string | null;
  /** UX-K1 — optional planner fields (nullable for legacy cards). */
  assignee_user_id: number | null;
  due_at: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  created_by: number;
  created_at: string;
  updated_at: string;
};
