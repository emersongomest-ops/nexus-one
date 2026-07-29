import { getAccessToken, getTenantId } from './session';
import {
  analyticsBase,
  billingBase,
  coreBase,
  newCorrelationId,
  ssoHeaders,
  ticketIntelligenceBase,
} from './services';

export type ApiErrorBody = {
  message?: string;
  error?: string;
};

export type TenantSummary = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message ?? `Request failed (${status})`);
    this.status = status;
    this.code = body.error;
  }
}

async function parseJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function issueToken(input: {
  email: string;
  password: string;
  deviceName?: string;
}): Promise<{
  token: string;
  token_type: string;
  default_tenant_id: string;
  tenants: TenantSummary[];
}> {
  const correlationId = newCorrelationId();
  const res = await fetch(`${coreBase()}/api/v1/auth/token`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ correlationId }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      password: input.password,
      device_name: input.deviceName ?? 'nexus-web',
    }),
  });

  const body = (await parseJson(res)) as ApiErrorBody & {
    token?: string;
    token_type?: string;
    default_tenant_id?: string;
    tenants?: TenantSummary[];
  };

  if (!res.ok || !body.token || !body.default_tenant_id) {
    throw new ApiError(res.status, body);
  }

  return {
    token: body.token,
    token_type: body.token_type ?? 'Bearer',
    default_tenant_id: body.default_tenant_id,
    tenants: body.tenants ?? [],
  };
}

export async function logout(options?: { token?: string }): Promise<void> {
  const token = options?.token ?? getAccessToken();
  if (!token) {
    return;
  }

  const res = await fetch(`${coreBase()}/api/v1/auth/logout`, {
    method: 'POST',
    headers: ssoHeaders({ token, correlationId: newCorrelationId() }),
  });

  if (!res.ok && res.status !== 401) {
    const body = (await parseJson(res)) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
}

export async function fetchMe(options?: {
  token?: string;
  tenantId?: string;
}): Promise<{
  tenant_id: string;
  user_id: number;
  email: string;
  name: string;
  role: string | null;
  service: string;
}> {
  const token = options?.token ?? getAccessToken();
  const tenantId = options?.tenantId ?? getTenantId();

  if (!token) {
    throw new ApiError(401, { message: 'Missing access token.', error: 'UNAUTHENTICATED' });
  }
  if (!tenantId) {
    throw new ApiError(400, { message: 'Missing tenant id.', error: 'TENANT_REQUIRED' });
  }

  const res = await fetch(`${coreBase()}/api/v1/me`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });

  const body = (await parseJson(res)) as ApiErrorBody & {
    tenant_id?: string;
    user_id?: number;
    email?: string;
    name?: string;
    role?: string | null;
    service?: string;
  };

  if (!res.ok || body.tenant_id === undefined || body.user_id === undefined) {
    throw new ApiError(res.status, body);
  }

  return {
    tenant_id: body.tenant_id,
    user_id: body.user_id,
    email: body.email ?? '',
    name: body.name ?? '',
    role: body.role ?? null,
    service: body.service ?? 'core-platform',
  };
}

export async function requestPasswordReset(email: string): Promise<{
  debug_reset_url?: string;
}> {
  const res = await fetch(`${coreBase()}/api/v1/auth/forgot-password`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  const body = (await parseJson(res)) as ApiErrorBody & {
    debug_reset_url?: string;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }

  return {
    debug_reset_url: body.debug_reset_url,
  };
}

export async function resetPassword(input: {
  email: string;
  token: string;
  password: string;
  passwordConfirmation: string;
}): Promise<void> {
  const res = await fetch(`${coreBase()}/api/v1/auth/reset-password`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      token: input.token,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    }),
  });

  const body = (await parseJson(res)) as ApiErrorBody;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
}

/** Analytics satélite (:8008) — mesmo Bearer do Core (SSO). */
export async function fetchAnalyticsOverview(period: 7 | 30 | 90): Promise<{
  source: string;
  period_days: number;
  kpis: {
    revenue_minor: number;
    accounts: number;
    nps: number;
    churn_risk: number;
    touches: number;
  };
  weeks: Array<{ label: string; revenue_minor: number; touches: number }>;
  accounts: Array<{
    id: string;
    name: string;
    segment: 'enterprise' | 'smb';
    channel: 'direct' | 'partner';
    mrr_minor: number;
    health: 'healthy' | 'watch' | 'risk';
    owner: string;
    touches: number;
  }>;
  live?: {
    open_tickets: number | null;
    has_subscription: boolean | null;
  };
}> {
  const token = getAccessToken();
  const tenantId = getTenantId();

  if (!token) {
    throw new ApiError(401, { message: 'Missing access token.', error: 'UNAUTHENTICATED' });
  }
  if (!tenantId) {
    throw new ApiError(400, { message: 'Missing tenant id.', error: 'TENANT_REQUIRED' });
  }

  const correlationId = newCorrelationId();
  const res = await fetch(
    `${analyticsBase()}/api/v1/analytics/overview?period=${period}`,
    {
      headers: ssoHeaders({ token, tenantId, correlationId }),
    },
  );

  const body = (await parseJson(res)) as ApiErrorBody & {
    source?: string;
    period_days?: number;
    kpis?: {
      revenue_minor: number;
      accounts: number;
      nps: number;
      churn_risk: number;
      touches: number;
    };
    weeks?: Array<{ label: string; revenue_minor: number; touches: number }>;
    accounts?: Array<{
      id: string;
      name: string;
      segment: 'enterprise' | 'smb';
      channel: 'direct' | 'partner';
      mrr_minor: number;
      health: 'healthy' | 'watch' | 'risk';
      owner: string;
      touches: number;
    }>;
    live?: {
      open_tickets: number | null;
      has_subscription: boolean | null;
    };
  };

  if (!res.ok || !body.source || !body.kpis || !body.weeks || !body.accounts) {
    throw new ApiError(res.status, body);
  }

  return {
    source: body.source,
    period_days: body.period_days ?? period,
    kpis: body.kpis,
    weeks: body.weeks,
    accounts: body.accounts,
    live: body.live,
  };
}

export { analyticsBase, billingBase, coreBase, ticketIntelligenceBase, newCorrelationId, ssoHeaders };
