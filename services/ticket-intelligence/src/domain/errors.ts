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

export function ticketForbiddenError(): DomainError {
  return new DomainError(
    'Only owner/admin/agent may change ticket status, priority, assignment or mark SLA breach.',
    'FORBIDDEN',
    403,
  );
}
