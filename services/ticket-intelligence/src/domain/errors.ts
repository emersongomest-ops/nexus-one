export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export function ticketClosedError(): DomainError {
  return new DomainError('Cannot breach a closed ticket.', 'TICKET_CLOSED', 422);
}

export function ticketNotFoundError(): DomainError {
  return new DomainError('Ticket not found.', 'TICKET_NOT_FOUND', 404);
}
