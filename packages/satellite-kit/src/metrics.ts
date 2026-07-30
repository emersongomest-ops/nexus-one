export type MetricsSnapshot = {
  http_requests_total: number;
  http_errors_total: number;
  domain_ops_total: number;
};

export class MetricsRegistry {
  private httpRequests = 0;
  private httpErrors = 0;
  private domainOps = 0;

  incHttpRequest(): void {
    this.httpRequests += 1;
  }

  incHttpError(): void {
    this.httpErrors += 1;
  }

  incDomainOp(): void {
    this.domainOps += 1;
  }

  snapshot(): MetricsSnapshot {
    return {
      http_requests_total: this.httpRequests,
      http_errors_total: this.httpErrors,
      domain_ops_total: this.domainOps,
    };
  }
}
