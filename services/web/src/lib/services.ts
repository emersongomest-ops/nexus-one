/** Shared SSO request helpers — one Bearer, many services (ADR-NX-008 §5). */

/**
 * Browser needs host-published URLs (localhost:800x).
 * Next.js Route Handlers inside Docker need compose DNS (service:port).
 */
function serviceBase(
  internalEnv: string | undefined,
  publicEnv: string | undefined,
  fallback: string,
): string {
  if (typeof window === 'undefined' && internalEnv?.trim()) {
    return internalEnv.trim();
  }
  return publicEnv?.trim() || fallback;
}

export function coreBase(): string {
  return serviceBase(
    process.env.CORE_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_API_BASE,
    'http://localhost:8001',
  );
}

export function cxBase(): string {
  return serviceBase(
    process.env.CX_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_CX_BASE,
    'http://localhost:8002',
  );
}

export function ticketIntelligenceBase(): string {
  return serviceBase(
    process.env.TICKET_INTELLIGENCE_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE,
    'http://localhost:8003',
  );
}

export function kiBase(): string {
  return serviceBase(
    process.env.KI_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_KI_BASE,
    'http://localhost:8004',
  );
}

export function aiGatewayBase(): string {
  return serviceBase(
    process.env.AI_GATEWAY_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_AI_GATEWAY_BASE,
    'http://localhost:8005',
  );
}

export function wfBase(): string {
  return serviceBase(
    process.env.WF_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_WF_BASE,
    'http://localhost:8006',
  );
}

export function billingBase(): string {
  return serviceBase(
    process.env.BILLING_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_BILLING_BASE,
    'http://localhost:8007',
  );
}

export function analyticsBase(): string {
  return serviceBase(
    process.env.ANALYTICS_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_ANALYTICS_BASE,
    'http://localhost:8008',
  );
}

export function notificationBase(): string {
  return serviceBase(
    process.env.NOTIFICATION_INTERNAL_BASE,
    process.env.NEXT_PUBLIC_NOTIFICATION_BASE,
    'http://localhost:8010',
  );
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

export type WorkspaceProductTab =
  | "dashboard"
  | "accounts"
  | "tickets"
  | "knowledge"
  | "team"
  | "billing"
  | "workflows"
  | "notifications"
  | "ai"
  | "account";

/** Product surface for each satellite (Diagnóstico → uso real). */
export const SATELLITE_PRODUCT_TAB: Partial<
  Record<string, WorkspaceProductTab>
> = {
  core: "account",
  cx: "accounts",
  ti: "tickets",
  ki: "knowledge",
  aig: "ai",
  wf: "workflows",
  billing: "billing",
  analytics: "dashboard",
  notification: "notifications",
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
    samplePath: '/api/v1/notifications/outbox',
  },
];
