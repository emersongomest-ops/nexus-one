import type { TicketMessage, TicketRow, TicketStatus, TicketTheme } from './types.js';

export type TicketStore = {
  create(input: {
    tenantId: string;
    userId: number;
    subject: string;
    description: string;
    theme: TicketTheme;
    slaDueAt: string;
  }): Promise<TicketRow>;
  listByTenant(tenantId: string, limit?: number): Promise<TicketRow[]>;
  findForTenant(tenantId: string, ticketId: string): Promise<TicketRow | null>;
  updateStatus(
    ticketId: string,
    status: TicketStatus,
    slaBreachedAt: string | null,
  ): Promise<TicketRow>;
  listMessages(tenantId: string, ticketId: string): Promise<TicketMessage[]>;
  addMessage(input: {
    tenantId: string;
    ticketId: string;
    authorId: number;
    body: string;
  }): Promise<TicketMessage>;
  close(): Promise<void>;
};
