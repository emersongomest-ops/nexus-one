import type {
  TicketMessage,
  TicketPriority,
  TicketRow,
  TicketStatus,
  TicketTheme,
} from './types.js';

export type TicketStore = {
  create(input: {
    tenantId: string;
    userId: number;
    subject: string;
    description: string;
    theme: TicketTheme;
    priority: TicketPriority;
    assigneeUserId: number | null;
    slaDueAt: string;
  }): Promise<TicketRow>;
  listByTenant(tenantId: string, limit?: number): Promise<TicketRow[]>;
  findForTenant(tenantId: string, ticketId: string): Promise<TicketRow | null>;
  updateStatus(
    ticketId: string,
    status: TicketStatus,
    slaBreachedAt: string | null,
  ): Promise<TicketRow>;
  updateFields(
    ticketId: string,
    fields: {
      status?: TicketStatus;
      slaBreachedAt?: string | null;
      priority?: TicketPriority;
      assigneeUserId?: number | null;
    },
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
