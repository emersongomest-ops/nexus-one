import type { TicketStore } from '../db/ticketStore.js';
import type { TicketMessage, TicketRow } from '../db/types.js';

export type ReplyResult = {
  message: TicketMessage;
  ticket: TicketRow;
};

/**
 * RN-TI-003: agent reply (author ≠ creator) stamps first_response_at once.
 */
export class ReplyToTicketAction {
  constructor(private readonly tickets: TicketStore) {}

  async execute(input: {
    tenantId: string;
    ticketId: string;
    authorId: number;
    body: string;
  }): Promise<ReplyResult> {
    const message = await this.tickets.addMessage(input);
    let ticket = await this.tickets.findForTenant(input.tenantId, input.ticketId);
    if (!ticket) {
      throw Object.assign(new Error('Ticket not found.'), {
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    }

    const isAgentReply = input.authorId !== ticket.created_by;
    if (isAgentReply && ticket.first_response_at === null) {
      ticket = await this.tickets.updateFields(ticket.id, {
        firstResponseAt: message.created_at,
      });
    }

    return { message, ticket };
  }
}
