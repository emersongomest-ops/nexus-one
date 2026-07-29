/** Shared SSO request helpers — one Bearer, many services (ADR-NX-008 §5). */

export function coreBase(): string {
  return process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8001';
}

export function analyticsBase(): string {
  return process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? 'http://localhost:8008';
}

export function ticketIntelligenceBase(): string {
  return process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE ?? 'http://localhost:8003';
}

export function billingBase(): string {
  return process.env.NEXT_PUBLIC_BILLING_BASE ?? 'http://localhost:8007';
}

export function newCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `corr-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 10)}`;
}

export type SsoHeaderInput = {
  token?: string;
  tenantId?: string;
  correlationId?: string;
  /** Extra headers (e.g. X-User-Id only if a gateway needs them — prefer Core introspect). */
  extra?: Record<string, string>;
};

export function ssoHeaders(input: SsoHeaderInput = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-Id': input.correlationId ?? newCorrelationId(),
  };

  if (input.token) {
    headers.Authorization = `Bearer ${input.token}`;
  }
  if (input.tenantId) {
    headers['X-Tenant-Id'] = input.tenantId;
  }

  return { ...headers, ...input.extra };
}
