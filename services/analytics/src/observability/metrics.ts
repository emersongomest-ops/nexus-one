export type MetricsSnapshot = {
  http_requests_total: number;
  http_errors_total: number;
  overview_served_total: number;
};

export class MetricsRegistry {
  private httpRequests = 0;
  private httpErrors = 0;
  private overviewServed = 0;

  incHttpRequest(): void {
    this.httpRequests += 1;
  }

  incHttpError(): void {
    this.httpErrors += 1;
  }

  incOverviewServed(): void {
    this.overviewServed += 1;
  }

  snapshot(): MetricsSnapshot {
    return {
      http_requests_total: this.httpRequests,
      http_errors_total: this.httpErrors,
      overview_served_total: this.overviewServed,
    };
  }
}
