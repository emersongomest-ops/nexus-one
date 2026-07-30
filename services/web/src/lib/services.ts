/** Shared SSO request helpers — one Bearer, many services (ADR-NX-008 §5). */

export function coreBase(): string {
  return process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8001';
}

export function cxBase(): string {
  return process.env.NEXT_PUBLIC_CX_BASE ?? 'http://localhost:8002';
}

export function ticketIntelligenceBase(): string {
  return process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE ?? 'http://localhost:8003';
}

export function kiBase(): string {
  return process.env.NEXT_PUBLIC_KI_BASE ?? 'http://localhost:8004';
}

export function aiGatewayBase(): string {
  return process.env.NEXT_PUBLIC_AI_GATEWAY_BASE ?? 'http://localhost:8005';
}

export function wfBase(): string {
  return process.env.NEXT_PUBLIC_WF_BASE ?? 'http://localhost:8006';
}

export function billingBase(): string {
  return process.env.NEXT_PUBLIC_BILLING_BASE ?? 'http://localhost:8007';
}

export function analyticsBase(): string {
  return process.env.NEXT_PUBLIC_ANALYTICS_BASE ?? 'http://localhost:8008';
}

export function notificationBase(): string {
  return process.env.NEXT_PUBLIC_NOTIFICATION_BASE ?? 'http://localhost:8010';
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
  tenantSlug?: string;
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
  if (input.tenantSlug) {
    headers['X-Tenant-Slug'] = input.tenantSlug;
  }

  return { ...headers, ...input.extra };
}

export type SatelliteProbe = {
  id: string;
  name: string;
  port: number;
  base: () => string;
  healthPath: string;
  /** Optional authenticated sample — proves SSO for active tenant. */
  samplePath?: string;
  sampleMethod?: 'GET' | 'POST';
  sampleBody?: Record<string, unknown>;
};

export const SATELLITE_PROBES: SatelliteProbe[] = [
  {
    id: 'core',
    name: 'Core Platform',
    port: 8001,
    base: coreBase,
    healthPath: '/up',
    samplePath: '/api/v1/me',
  },
  {
    id: 'cx',
    name: 'Customer Experience',
    port: 8002,
    base: cxBase,
    healthPath: '/health',
    samplePath: '/api/v1/cx/summary',
  },
  {
    id: 'ti',
    name: 'Ticket Intelligence',
    port: 8003,
    base: ticketIntelligenceBase,
    healthPath: '/health',
    samplePath: '/api/v1/tickets',
  },
  {
    id: 'ki',
    name: 'Knowledge Intelligence',
    port: 8004,
    base: kiBase,
    healthPath: '/health',
    samplePath: '/api/v1/knowledge/search?q=boleto',
  },
  {
    id: 'aig',
    name: 'AI Gateway',
    port: 8005,
    base: aiGatewayBase,
    healthPath: '/health',
    samplePath: '/api/v1/ai/prompts',
  },
  {
    id: 'wf',
    name: 'Workflow Engine',
    port: 8006,
    base: wfBase,
    healthPath: '/health',
    samplePath: '/api/v1/workflows/rules',
  },
  {
    id: 'billing',
    name: 'Billing',
    port: 8007,
    base: billingBase,
    healthPath: '/up',
    samplePath: '/api/v1/billing/plans',
  },
  {
    id: 'analytics',
    name: 'Analytics',
    port: 8008,
    base: analyticsBase,
    healthPath: '/health',
    samplePath: '/api/v1/analytics/overview?period=30',
  },
  {
    id: 'notification',
    name: 'Notification',
    port: 8010,
    base: notificationBase,
    healthPath: '/health',
  },
];
