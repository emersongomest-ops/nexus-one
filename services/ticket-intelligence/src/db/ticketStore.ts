import type { TicketRow, TicketStatus } from './types.js';

export type TicketStore = {
  create(input: {
    tenantId: string;
    userId: number;
    subject: string;
    slaDueAt: string;
  }): Promise<TicketRow>;
  listByTenant(tenantId: string, limit?: number): Promise<TicketRow[]>;
  findForTenant(tenantId: string, ticketId: string): Promise<TicketRow | null>;
  updateStatus(
    ticketId: string,
    status: TicketStatus,
    slaBreachedAt: string | null,
  ): Promise<TicketRow>;
  close(): Promise<void>;
};
