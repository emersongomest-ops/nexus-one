/** Minimal in-process counters (RNF-NX-005 O3) until Prometheus exporter. */
export type MetricsSnapshot = {
  http_requests_total: number;
  http_errors_total: number;
  ticket_created_total: number;
  ticket_sla_breached_total: number;
};

export class MetricsRegistry {
  private httpRequests = 0;
  private httpErrors = 0;
  private ticketCreated = 0;
  private ticketSlaBreached = 0;

  incHttpRequest(): void {
    this.httpRequests += 1;
  }

  incHttpError(): void {
    this.httpErrors += 1;
  }

  incTicketCreated(): void {
    this.ticketCreated += 1;
  }

  incTicketSlaBreached(): void {
    this.ticketSlaBreached += 1;
  }

  snapshot(): MetricsSnapshot {
    return {
      http_requests_total: this.httpRequests,
      http_errors_total: this.httpErrors,
      ticket_created_total: this.ticketCreated,
      ticket_sla_breached_total: this.ticketSlaBreached,
    };
  }
}
