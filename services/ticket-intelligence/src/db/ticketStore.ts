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
    team: string | null;
    area: string | null;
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
      firstResponseAt?: string | null;
      slaDueAt?: string | null;
      priority?: TicketPriority;
      assigneeUserId?: number | null;
      team?: string | null;
      area?: string | null;
    },
  ): Promise<TicketRow>;
  listMessages(tenantId: string, ticketId: string): Promise<TicketMessage[]>;
  addMessage(input: {
    tenantId: string;
    ticketId: string;
    authorId: number;
    body: string;
  }): Promise<TicketMessage>;
  /** Open tickets past first-response due without response (RN-TI-003). */
  listOverdueFirstResponse(tenantId: string, nowIso: string): Promise<TicketRow[]>;
  /**
   * ADR-NX-033 — redact free-text authored by subject; clear assignee.
   * Pseudonymous user ids remain (Core already anonymized the account).
   */
  eraseSubject(userId: string): Promise<{
    messages_redacted: number;
    tickets_redacted: number;
    assignees_cleared: number;
  }>;
  close(): Promise<void>;
};
