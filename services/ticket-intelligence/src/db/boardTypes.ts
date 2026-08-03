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
  created_by: number;
  created_at: string;
  updated_at: string;
};
