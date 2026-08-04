import { getAccessToken, getTenantId, getTenants } from './session';
import {
  analyticsBase,
  billingBase,
  coreBase,
  newCorrelationId,
  ssoHeaders,
  ticketIntelligenceBase,
} from './services';

function activeTenantSlug(tenantId?: string | null): string | undefined {
  const id = tenantId ?? getTenantId();
  if (!id) return undefined;
  return getTenants().find((t) => t.id === id)?.slug;
}

function activeTenantRole(tenantId?: string | null): string | undefined {
  const id = tenantId ?? getTenantId();
  if (!id) return undefined;
  return getTenants().find((t) => t.id === id)?.role;
}

export function canManageTenant(role?: string | null): boolean {
  const r = (role ?? activeTenantRole() ?? '').toLowerCase();
  return r === 'owner' || r === 'admin' || r === 'super';
}

/** CRM mutations (create/edit/delete accounts) — HQ only. */
export function canMutateAccounts(role?: string | null): boolean {
  return canManageTenant(role);
}

/** AI assist on tickets — HQ operators (owner/admin/super). */
export function canUseAiAssist(role?: string | null): boolean {
  return canManageTenant(role);
}

/** Diagnostics / probes — platform.super or platform.diagnostics (ADR-NX-011). */
export function canUseDiagnostics(opts?: {
  platformSuper?: boolean | null;
  platformDiagnostics?: boolean | null;
}): boolean {
  return Boolean(opts?.platformSuper || opts?.platformDiagnostics);
}

export function isPartnerTenantSlug(slug?: string | null): boolean {
  return (slug ?? '').toLowerCase().includes('partner');
}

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
    // R6-02 — never bake HTTP status into the default message (UI must stay human).
    // Prefer `userFacingApiMessage(err, t)` at display sites.
    super(body.message ?? "Request failed");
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
  cpf?: string | null;
  avatar_url?: string | null;
  role: string | null;
  service: string;
  platform_super: boolean;
  platform_diagnostics: boolean;
  attributes?: {
    platform?: { super?: boolean; diagnostics?: boolean };
    tenant?: { role?: string | null; membership_status?: string | null };
  };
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
    cpf?: string | null;
    avatar_url?: string | null;
    role?: string | null;
    service?: string;
    platform_super?: boolean;
    platform_diagnostics?: boolean;
    attributes?: {
      platform?: { super?: boolean; diagnostics?: boolean };
      tenant?: { role?: string | null; membership_status?: string | null };
    };
  };

  if (!res.ok || body.tenant_id === undefined || body.user_id === undefined) {
    throw new ApiError(res.status, body);
  }

  return {
    tenant_id: body.tenant_id,
    user_id: body.user_id,
    email: body.email ?? '',
    name: body.name ?? '',
    cpf: body.cpf ?? null,
    avatar_url: body.avatar_url ?? null,
    role: body.role ?? null,
    service: body.service ?? 'core-platform',
    platform_super: Boolean(body.platform_super),
    platform_diagnostics: Boolean(body.platform_diagnostics),
    attributes: body.attributes,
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
  const res = await fetch(`/api/analytics/overview?period=${period}`, {
    headers: ssoHeaders({
      token,
      tenantId,
      tenantSlug: activeTenantSlug(tenantId),
      correlationId,
    }),
    signal: AbortSignal.timeout(12_000),
  });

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

export type MembershipRow = {
  id: string;
  tenant_id: string;
  user_id: number;
  email: string | null;
  name: string | null;
  job_title?: string | null;
  role: string;
  status: string;
  permission_profile_id?: string | null;
  permission_profile_name?: string | null;
  tags?: string[];
};

export type BillingPlan = {
  id: string;
  code: string;
  name: string;
  price_minor: number;
  currency: string;
  interval: string;
  max_seats?: number;
  features?: Record<string, boolean | string | number>;
};

export type BillingSubscription = {
  id: string;
  tenant_id: string;
  plan_id?: string;
  status: string;
  plan?: BillingPlan | null;
};

export type TicketTheme =
  | 'general'
  | 'billing'
  | 'technical'
  | 'onboarding'
  | 'other';

export type TicketRow = {
  id: string;
  number?: string;
  tenant_id: string;
  subject?: string;
  title?: string;
  description?: string;
  theme?: TicketTheme | string;
  status: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent' | string;
  assignee_user_id?: number | null;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  sla_due_at?: string | null;
  sla_breached_at?: string | null;
  first_response_at?: string | null;
  sla_phase?: 'met' | 'ok' | 'at_risk' | 'breached' | 'awaiting' | string;
  team?: string | null;
  area?: string | null;
};

export type TicketDashboard = {
  open: number;
  awaiting_first_response: number;
  at_risk: number;
  breached: number;
  gmud: number;
  closed: number;
};

/** Work kanban (ADR-NX-043) — not ticket statuses. */
export type WorkBoard = {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  created_by: number;
  created_at: string;
  updated_at: string;
};

export type WorkColumn = {
  id: string;
  board_id: string;
  tenant_id: string;
  name: string;
  position: number;
};

export type WorkCard = {
  id: string;
  board_id: string;
  column_id: string;
  tenant_id: string;
  number: string;
  title: string;
  description: string;
  position: number;
  ticket_id: string | null;
  assignee_user_id?: number | null;
  due_at?: string | null;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  created_by: number;
};

export type WorkBoardDetail = {
  board: WorkBoard;
  columns: WorkColumn[];
  cards: WorkCard[];
};

export type GmudStage =
  | 'aguardando_aprovacao'
  | 'aprovado'
  | 'analise'
  | 'desenvolvimento'
  | 'testes'
  | 'encerrada'
  | 'cancelada';

export type GmudApprover = {
  user_id: number;
  approved: boolean;
  approved_at: string | null;
};

export type GmudPlanning = {
  what_why?: string | null;
  scheduled_at?: string | null;
  risk_level?: string | null;
  impl_window?: string | null;
  validation_window?: string | null;
  rollback_plan?: string | null;
  pre_tests?: string | null;
  impacted_areas?: string | null;
  user_impact_during?: string | null;
  user_impact_after?: string | null;
  end_users_impacts?: string | null;
  post_verification?: string | null;
  closing_notes?: string | null;
  notes?: string | null;
  [key: string]: unknown;
};

export const GMUD_STAGE_ORDER: GmudStage[] = [
  'aguardando_aprovacao',
  'aprovado',
  'analise',
  'desenvolvimento',
  'testes',
  'encerrada',
];

export type GmudRow = {
  id: string;
  tenant_id: string;
  number: string;
  stage: GmudStage | string;
  requesting_area: string;
  description: string;
  impl_team_ids: string[];
  impl_user_ids: number[];
  linked_ticket_ids: string[];
  linked_card_ids: string[];
  approvers: GmudApprover[];
  planning: GmudPlanning;
  created_by: number;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
};

export type TicketMessage = {
  id: string;
  ticket_id: string;
  tenant_id: string;
  author_id: number;
  body: string;
  created_at: string;
};

export type TicketDetail = {
  ticket: TicketRow;
  messages: TicketMessage[];
};

export type CxAccount = {
  id: string;
  tenant_id: string;
  name: string;
  segment: 'enterprise' | 'smb';
  channel: 'direct' | 'partner';
  mrr_minor: number;
  owner: string;
  touches: number;
  primary_contact_email: string | null;
  health: 'healthy' | 'watch' | 'risk';
  created_at?: string;
  updated_at?: string;
};

export type CxAccountInput = {
  name: string;
  segment: 'enterprise' | 'smb';
  channel: 'direct' | 'partner';
  mrr_minor: number;
  owner: string;
  touches?: number;
  primary_contact_email?: string | null;
};

async function authTenant(): Promise<{ token: string; tenantId: string }> {
  const token = getAccessToken();
  const tenantId = getTenantId();
  if (!token) {
    throw new ApiError(401, { message: 'Missing access token.', error: 'UNAUTHENTICATED' });
  }
  if (!tenantId) {
    throw new ApiError(400, { message: 'Missing tenant id.', error: 'TENANT_REQUIRED' });
  }
  return { token, tenantId };
}

export type PrivacyConsentState = {
  accepted: boolean;
  policy_version: string;
  purpose: string;
  accepted_at: string | null;
};

/** ADR-NX-022 — null when anonymous / offline. */
export async function fetchPrivacyConsent(): Promise<PrivacyConsentState | null> {
  try {
    const { token, tenantId } = await authTenant();
    const res = await fetch('/api/privacy/consent', {
      headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    });
    if (!res.ok) return null;
    return (await parseJson(res)) as PrivacyConsentState;
  } catch {
    return null;
  }
}

export async function postPrivacyConsent(): Promise<PrivacyConsentState | null> {
  try {
    const { token, tenantId } = await authTenant();
    const res = await fetch('/api/privacy/consent', {
      method: 'POST',
      headers: {
        ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) return null;
    return (await parseJson(res)) as PrivacyConsentState;
  } catch {
    return null;
  }
}

/** ADR-NX-023 — titular data export (Core snapshot). */
export async function exportMyData(): Promise<Record<string, unknown>> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/privacy/dsar', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export type EraseAccountResult = {
  core_erased: boolean;
  satellites_complete: boolean;
  status: 'complete' | 'partial';
  satellites: Record<string, { status: 'ok' | 'error' | 'skipped'; detail?: string | null }>;
};

/**
 * ADR-NX-023 / ADR-NX-029 — erase/anonymize self. Returns the fan-out result so the caller
 * can tell the user honestly whether every satellite confirmed, instead of assuming success.
 */
export async function eraseMyAccount(): Promise<EraseAccountResult> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/privacy/dsar', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ confirm: true }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & Partial<EraseAccountResult>;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    core_erased: Boolean(body.core_erased),
    satellites_complete: Boolean(body.satellites_complete),
    status: body.status === 'complete' ? 'complete' : 'partial',
    satellites: body.satellites ?? {},
  };
}

function unwrapList<T>(body: unknown): T[] {
  if (Array.isArray(body)) return body as T[];
  if (body && typeof body === 'object' && Array.isArray((body as { data?: unknown }).data)) {
    return (body as { data: T[] }).data;
  }
  return [];
}

export async function updateMe(
  name: string,
  opts?: { cpf?: string | null },
): Promise<{
  tenant_id: string;
  user_id: number;
  email: string;
  name: string;
  cpf?: string | null;
  role: string | null;
  service: string;
}> {
  const { token, tenantId } = await authTenant();
  const payload: Record<string, unknown> = { name };
  if (opts && 'cpf' in opts) {
    payload.cpf = opts.cpf;
  }
  const res = await fetch(`${coreBase()}/api/v1/me`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    tenant_id?: string;
    user_id?: number;
    email?: string;
    name?: string;
    cpf?: string | null;
    role?: string | null;
    service?: string;
  };
  if (!res.ok || body.user_id === undefined) {
    throw new ApiError(res.status, body);
  }
  return {
    tenant_id: body.tenant_id ?? tenantId,
    user_id: body.user_id,
    email: body.email ?? '',
    name: body.name ?? name,
    cpf: body.cpf ?? null,
    role: body.role ?? null,
    service: body.service ?? 'core-platform',
  };
}

export async function uploadAvatar(file: File): Promise<{ avatar_url: string | null }> {
  const { token, tenantId } = await authTenant();
  const form = new FormData();
  form.append('avatar', file);
  const res = await fetch(`${coreBase()}/api/v1/me/avatar`, {
    method: 'POST',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    body: form,
  });
  const body = (await parseJson(res)) as ApiErrorBody & { avatar_url?: string | null };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return { avatar_url: body.avatar_url ?? null };
}

export async function deleteAvatar(): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/me/avatar`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export type ActivityEvent = {
  id: number;
  tenant_id: string | null;
  type: string;
  meta: Record<string, unknown> | null;
  created_at: string;
};

export async function fetchMyActivity(opts?: {
  limit?: number;
  offset?: number;
}): Promise<{ data: ActivityEvent[]; meta: { has_more: boolean } }> {
  const { token, tenantId } = await authTenant();
  const params = new URLSearchParams();
  if (opts?.limit) params.set('limit', String(opts.limit));
  if (opts?.offset) params.set('offset', String(opts.offset));
  const qs = params.toString();
  const res = await fetch(`${coreBase()}/api/v1/me/activity${qs ? `?${qs}` : ''}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: ActivityEvent[];
    meta?: { has_more?: boolean };
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return { data: body.data ?? [], meta: { has_more: Boolean(body.meta?.has_more) } };
}

export type TenantAuditEvent = ActivityEvent & {
  user_id: number;
  user_name: string | null;
  user_email: string | null;
};

export async function fetchTenantAuditActivity(opts?: {
  limit?: number;
  offset?: number;
  type?: string;
}): Promise<{ data: TenantAuditEvent[]; meta: { has_more: boolean } }> {
  const { token, tenantId } = await authTenant();
  const params = new URLSearchParams();
  if (opts?.limit) params.set('limit', String(opts.limit));
  if (opts?.offset) params.set('offset', String(opts.offset));
  if (opts?.type) params.set('type', opts.type);
  const qs = params.toString();
  const res = await fetch(`${coreBase()}/api/v1/audit/activity${qs ? `?${qs}` : ''}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: TenantAuditEvent[];
    meta?: { has_more?: boolean };
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return { data: body.data ?? [], meta: { has_more: Boolean(body.meta?.has_more) } };
}

/** LOG-01 — discover distinct audit activity types for filter UI. */
export async function fetchAuditActivityTypes(): Promise<{
  data: string[];
  catalog: string[];
}> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/audit/activity/types`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: string[];
    catalog?: string[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    data: body.data ?? [],
    catalog: body.catalog ?? [],
  };
}

export type AppLogLine = {
  ts: string;
  line: string;
  service: string;
};

/** LOG-01 — BFF Loki allowlist proxy. */
export async function fetchAppLogs(opts: {
  service: string;
  contains?: string;
  correlationId?: string;
  limit?: number;
}): Promise<{
  query: string;
  service: string;
  data: AppLogLine[];
  meta: { limit: number; count: number };
}> {
  const { token, tenantId } = await authTenant();
  const params = new URLSearchParams();
  params.set('service', opts.service);
  if (opts.contains) params.set('contains', opts.contains);
  if (opts.correlationId) params.set('correlation_id', opts.correlationId);
  if (opts.limit) params.set('limit', String(opts.limit));
  const res = await fetch(`/api/obs/logs?${params}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    query?: string;
    service?: string;
    data?: AppLogLine[];
    meta?: { limit?: number; count?: number };
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    query: body.query ?? '',
    service: body.service ?? opts.service,
    data: body.data ?? [],
    meta: {
      limit: body.meta?.limit ?? opts.limit ?? 50,
      count: body.meta?.count ?? body.data?.length ?? 0,
    },
  };
}

export async function changePassword(input: {
  password: string;
  password_confirmation: string;
}): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/me/password`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export async function fetchMemberships(): Promise<MembershipRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/memberships`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<MembershipRow>(body);
}

export type NamedOrgGroup = {
  id: string;
  tenant_id: string;
  name: string;
  description?: string | null;
  user_ids: number[];
  users?: Array<{ id: number; name?: string | null; email?: string | null }>;
};

async function fetchNamedOrgGroups(path: string): Promise<NamedOrgGroup[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}${path}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<NamedOrgGroup>(body);
}

async function mutateNamedOrgGroup(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  input?: { name?: string; description?: string | null; user_ids?: number[] },
): Promise<NamedOrgGroup | void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}${path}`, {
    method,
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      ...(method === "DELETE" ? {} : { "Content-Type": "application/json" }),
    },
    body: method === "DELETE" ? undefined : JSON.stringify(input ?? {}),
  });
  if (method === "DELETE") {
    if (!res.ok) {
      throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
    }
    return;
  }
  const body = (await parseJson(res)) as ApiErrorBody & NamedOrgGroup;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body as NamedOrgGroup;
}

export function fetchOpsTeams(): Promise<NamedOrgGroup[]> {
  return fetchNamedOrgGroups("/api/v1/teams");
}

export function createOpsTeam(input: {
  name: string;
  description?: string | null;
  user_ids?: number[];
}): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup("/api/v1/teams", "POST", input) as Promise<NamedOrgGroup>;
}

export function updateOpsTeam(
  id: string,
  input: { name: string; description?: string | null; user_ids?: number[] },
): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup(
    `/api/v1/teams/${encodeURIComponent(id)}`,
    "PATCH",
    input,
  ) as Promise<NamedOrgGroup>;
}

export function deleteOpsTeam(id: string): Promise<void> {
  return mutateNamedOrgGroup(
    `/api/v1/teams/${encodeURIComponent(id)}`,
    "DELETE",
  ) as Promise<void>;
}

export function fetchApproverGroups(): Promise<NamedOrgGroup[]> {
  return fetchNamedOrgGroups("/api/v1/approver-groups");
}

export function createApproverGroup(input: {
  name: string;
  description?: string | null;
  user_ids?: number[];
}): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup(
    "/api/v1/approver-groups",
    "POST",
    input,
  ) as Promise<NamedOrgGroup>;
}

export function updateApproverGroup(
  id: string,
  input: { name: string; description?: string | null; user_ids?: number[] },
): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup(
    `/api/v1/approver-groups/${encodeURIComponent(id)}`,
    "PATCH",
    input,
  ) as Promise<NamedOrgGroup>;
}

export function deleteApproverGroup(id: string): Promise<void> {
  return mutateNamedOrgGroup(
    `/api/v1/approver-groups/${encodeURIComponent(id)}`,
    "DELETE",
  ) as Promise<void>;
}

export function fetchOpsSectors(): Promise<NamedOrgGroup[]> {
  return fetchNamedOrgGroups("/api/v1/sectors");
}

export function createOpsSector(input: {
  name: string;
  description?: string | null;
  user_ids?: number[];
}): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup("/api/v1/sectors", "POST", input) as Promise<NamedOrgGroup>;
}

export function updateOpsSector(
  id: string,
  input: { name: string; description?: string | null; user_ids?: number[] },
): Promise<NamedOrgGroup> {
  return mutateNamedOrgGroup(
    `/api/v1/sectors/${encodeURIComponent(id)}`,
    "PATCH",
    input,
  ) as Promise<NamedOrgGroup>;
}

export function deleteOpsSector(id: string): Promise<void> {
  return mutateNamedOrgGroup(
    `/api/v1/sectors/${encodeURIComponent(id)}`,
    "DELETE",
  ) as Promise<void>;
}

export async function inviteMembership(input: {
  email: string;
  role: string;
  password?: string;
  password_confirmation?: string;
  name?: string;
  cpf?: string;
  job_title?: string;
  team_id?: string | null;
  permission_profile_id?: string | null;
}): Promise<MembershipRow> {
  return includeMembership(input);
}

/** Include member on tenant (RN-BILL-003 / USR-01) — preferred name vs invite. */
export async function includeMembership(input: {
  email: string;
  role: string;
  password?: string;
  password_confirmation?: string;
  name?: string;
  cpf?: string;
  job_title?: string;
  team_id?: string | null;
  permission_profile_id?: string | null;
}): Promise<MembershipRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/memberships`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & MembershipRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updateMembership(
  membershipId: string,
  patch: {
    role?: string;
    status?: string;
    tags?: string[];
    job_title?: string | null;
    permission_profile_id?: string | null;
  },
): Promise<MembershipRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/memberships/${membershipId}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(patch),
  });
  const body = (await parseJson(res)) as ApiErrorBody & MembershipRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function revokeMembership(membershipId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/memberships/${membershipId}`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export type PermissionProfileRow = {
  id: string;
  name: string;
  description: string | null;
  scope: 'tenant' | 'platform';
  owner_tenant_id: string | null;
  owner_tenant_name: string | null;
  created_by_user_id: number;
  created_by_name: string | null;
  grants_platform_super: boolean;
  visible_to_client: boolean;
  capabilities: string[];
  tenant_ids: string[];
  tenant_names: string[];
  created_at: string | null;
  updated_at: string | null;
};

export async function fetchPermissionProfiles(): Promise<PermissionProfileRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/permission-profiles`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<PermissionProfileRow>(body);
}

export async function fetchPermissionCapabilities(): Promise<string[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/permission-profiles/capabilities`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & { data?: string[] };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export async function createPermissionProfile(input: {
  name: string;
  description?: string;
  scope: 'tenant' | 'platform';
  capabilities: string[];
  grantsPlatformSuper?: boolean;
  visibleToClient?: boolean;
  tenantIds?: string[];
}): Promise<PermissionProfileRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/permission-profiles`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: input.name,
      description: input.description,
      scope: input.scope,
      capabilities: input.capabilities,
      grants_platform_super: input.grantsPlatformSuper ?? false,
      visible_to_client: input.visibleToClient ?? false,
      tenant_ids: input.tenantIds ?? [],
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & PermissionProfileRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updatePermissionProfile(
  profileId: string,
  patch: {
    name?: string;
    description?: string | null;
    capabilities?: string[];
    visibleToClient?: boolean;
    tenantIds?: string[];
  },
): Promise<PermissionProfileRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/permission-profiles/${profileId}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: patch.name,
      description: patch.description,
      capabilities: patch.capabilities,
      visible_to_client: patch.visibleToClient,
      tenant_ids: patch.tenantIds,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & PermissionProfileRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function deletePermissionProfile(profileId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/permission-profiles/${profileId}`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export type TenantAdminRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan_code: string | null;
  seat_quota: number | null;
  created_at: string | null;
  updated_at: string | null;
};

/** ENV-01 — platform.super environments. */
export async function fetchTenantsAdmin(): Promise<TenantAdminRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/tenants`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<TenantAdminRow>(body);
}

export async function createTenantAdmin(input: {
  name: string;
  slug: string;
  status?: string;
  planCode?: string | null;
  seatQuota?: number | null;
}): Promise<TenantAdminRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/tenants`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: input.name,
      slug: input.slug,
      status: input.status,
      plan_code: input.planCode ?? null,
      seat_quota: input.seatQuota ?? null,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TenantAdminRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updateTenantAdmin(
  id: string,
  patch: {
    name?: string;
    slug?: string;
    status?: string;
    planCode?: string | null;
    seatQuota?: number | null;
  },
): Promise<TenantAdminRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/tenants/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: patch.name,
      slug: patch.slug,
      status: patch.status,
      plan_code: patch.planCode,
      seat_quota: patch.seatQuota,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TenantAdminRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function archiveTenantAdmin(id: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`${coreBase()}/api/v1/tenants/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

/** Only owner/admin/super may open the Permissions screen (mirrors canManageTenant). */
export function canManagePermissions(role?: string | null): boolean {
  return canManageTenant(role);
}

export async function fetchBillingPlans(): Promise<BillingPlan[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/billing/plans`, {
    headers: ssoHeaders({
      token,
      tenantId,
      correlationId: newCorrelationId(),
      extra: { 'X-Tenant-Role': activeTenantRole(tenantId) ?? 'member' },
    }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<BillingPlan>(body);
}

export async function fetchBillingSubscription(): Promise<BillingSubscription | null> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/billing/subscription`, {
    headers: ssoHeaders({
      token,
      tenantId,
      correlationId: newCorrelationId(),
      extra: { 'X-Tenant-Role': activeTenantRole(tenantId) ?? 'member' },
    }),
  });
  if (res.status === 404) return null;
  const body = (await parseJson(res)) as ApiErrorBody & BillingSubscription;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function subscribeToPlan(planId: string): Promise<BillingSubscription> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/billing/subscription`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({
        token,
        tenantId,
        correlationId: newCorrelationId(),
        extra: { 'X-Tenant-Role': activeTenantRole(tenantId) ?? 'member' },
      }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ plan_id: planId }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & BillingSubscription;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function fetchTickets(): Promise<TicketRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<TicketRow>(body);
}

export async function fetchTicketDashboard(): Promise<TicketDashboard> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets/dashboard`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TicketDashboard;
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    open: Number(body.open ?? 0),
    awaiting_first_response: Number(body.awaiting_first_response ?? 0),
    at_risk: Number(body.at_risk ?? 0),
    breached: Number(body.breached ?? 0),
    gmud: Number(body.gmud ?? 0),
    closed: Number(body.closed ?? 0),
  };
}

export async function fetchTicketDetail(ticketId: string): Promise<TicketDetail> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TicketDetail;
  if (!res.ok || !body.ticket?.id) {
    throw new ApiError(res.status, body);
  }
  return {
    ticket: body.ticket,
    messages: Array.isArray(body.messages) ? body.messages : [],
  };
}

export async function createTicket(input: {
  subject: string;
  description?: string;
  theme?: TicketTheme;
  team?: string | null;
  area?: string | null;
}): Promise<TicketRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      subject: input.subject,
      description: input.description ?? '',
      theme: input.theme ?? 'general',
      team: input.team ?? null,
      area: input.area ?? null,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TicketRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function replyToTicket(ticketId: string, bodyText: string): Promise<TicketMessage> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/replies`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ body: bodyText }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TicketMessage;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function markTicketSlaBreach(ticketId: string): Promise<TicketRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/tickets/${encodeURIComponent(ticketId)}/sla-breach`,
    {
      method: 'POST',
      headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    },
  );
  const body = (await parseJson(res)) as ApiErrorBody & TicketRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updateTicketStatus(
  ticketId: string,
  status: 'open' | 'gmud' | 'sla_breached' | 'closed',
): Promise<TicketRow> {
  return updateTicket(ticketId, { status });
}

export async function updateTicket(
  ticketId: string,
  patch: {
    status?: 'open' | 'gmud' | 'sla_breached' | 'closed';
    priority?: 'low' | 'normal' | 'high' | 'urgent';
    assignee_user_id?: number | null;
    team?: string | null;
    area?: string | null;
  },
): Promise<TicketRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(patch),
  });
  const body = (await parseJson(res)) as ApiErrorBody & TicketRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function fetchBoards(): Promise<WorkBoard[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/boards`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) throw new ApiError(res.status, body as ApiErrorBody);
  return unwrapList<WorkBoard>(body);
}

export async function createBoard(input: {
  name: string;
  description?: string;
}): Promise<{ board: WorkBoard; columns: WorkColumn[] }> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/boards`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: input.name,
      description: input.description ?? '',
      with_default_columns: true,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    board?: WorkBoard;
    columns?: WorkColumn[];
  };
  if (!res.ok || !body.board?.id) throw new ApiError(res.status, body);
  return { board: body.board, columns: body.columns ?? [] };
}

export async function fetchBoardDetail(boardId: string): Promise<WorkBoardDetail> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & WorkBoardDetail;
  if (!res.ok || !body.board?.id) throw new ApiError(res.status, body);
  return {
    board: body.board,
    columns: Array.isArray(body.columns) ? body.columns : [],
    cards: Array.isArray(body.cards) ? body.cards : [],
  };
}

export async function createBoardCard(
  boardId: string,
  input: {
    column_id: string;
    title: string;
    description?: string;
    assignee_user_id?: number | null;
    due_at?: string | null;
    priority?: 'low' | 'normal' | 'high' | 'urgent';
  },
): Promise<WorkCard> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}/cards`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & WorkCard;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function moveBoardCard(
  boardId: string,
  cardId: string,
  input: { column_id: string; position?: number },
): Promise<WorkCard> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}/move`,
    {
      method: 'POST',
      headers: {
        ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
  const body = (await parseJson(res)) as ApiErrorBody & WorkCard;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function fetchGmuds(): Promise<GmudRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) throw new ApiError(res.status, body as ApiErrorBody);
  return unwrapList<GmudRow>(body);
}

export async function fetchGmud(gmudId: string): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds/${encodeURIComponent(gmudId)}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function createGmud(input: {
  requesting_area: string;
  description?: string;
  approver_user_ids: number[];
  impl_team_ids?: string[];
  impl_user_ids?: number[];
  linked_ticket_ids?: string[];
  linked_card_ids?: string[];
  planning?: GmudPlanning;
}): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function patchGmud(
  gmudId: string,
  input: {
    requesting_area?: string;
    description?: string;
    approver_user_ids?: number[];
    impl_team_ids?: string[];
    impl_user_ids?: number[];
    linked_ticket_ids?: string[];
    linked_card_ids?: string[];
    planning?: GmudPlanning;
  },
): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds/${encodeURIComponent(gmudId)}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function createBoardColumn(
  boardId: string,
  input: { name: string; position?: number },
): Promise<WorkColumn> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}/columns`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & WorkColumn;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function updateBoardColumn(
  boardId: string,
  columnId: string,
  input: { name?: string; position?: number },
): Promise<WorkColumn> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/boards/${encodeURIComponent(boardId)}/columns/${encodeURIComponent(columnId)}`,
    {
      method: 'PATCH',
      headers: {
        ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
  const body = (await parseJson(res)) as ApiErrorBody & WorkColumn;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function deleteBoardColumn(boardId: string, columnId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/boards/${encodeURIComponent(boardId)}/columns/${encodeURIComponent(columnId)}`,
    {
      method: 'DELETE',
      headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    },
  );
  if (!res.ok && res.status !== 204) {
    const body = (await parseJson(res)) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
}

export async function updateBoardCard(
  boardId: string,
  cardId: string,
  input: { title?: string; description?: string; position?: number },
): Promise<WorkCard> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}`,
    {
      method: 'PATCH',
      headers: {
        ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
  const body = (await parseJson(res)) as ApiErrorBody & WorkCard;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function deleteBoardCard(boardId: string, cardId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}`,
    {
      method: 'DELETE',
      headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    },
  );
  if (!res.ok && res.status !== 204) {
    const body = (await parseJson(res)) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
}

export async function approveGmud(gmudId: string): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds/${encodeURIComponent(gmudId)}/approve`, {
    method: 'POST',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function advanceGmud(gmudId: string): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds/${encodeURIComponent(gmudId)}/advance`, {
    method: 'POST',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export async function cancelGmud(gmudId: string): Promise<GmudRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/gmuds/${encodeURIComponent(gmudId)}/cancel`, {
    method: 'POST',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & GmudRow;
  if (!res.ok || !body.id) throw new ApiError(res.status, body);
  return body;
}

export type AiCitation = {
  source?: string;
  title?: string;
  excerpt?: string;
};

export type AiPromptMeta = {
  id: string;
  version: string;
  description: string;
};

export type AiCompletion = {
  id?: string;
  answer: string;
  provider: string;
  /** LIVE4-03 — explicit flag from the gateway so callers don't have to string-match `provider`. */
  stub?: boolean;
  model?: string;
  prompt_id: string;
  conversation_id?: string;
  citations?: AiCitation[];
  citations_source?: string;
  confidence?: number;
  eval?: {
    moderation?: {
      input?: string;
      output?: string;
      flags?: string[];
    };
    hallucination_risk?: number;
    citation_coverage?: number;
    tools_used?: number;
    confidence?: number;
    flags?: string[];
  };
  tool_calls?: Array<{
    id: string;
    name: string;
    status: string;
    result_summary?: string;
  }>;
  locale?: string;
  title?: string;
};

export async function fetchAiPrompts(): Promise<AiPromptMeta[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/ai/prompts', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: AiPromptMeta[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export async function completeAi(input: {
  prompt: string;
  promptId?: string;
  locale?: string;
  conversationId?: string;
  messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<AiCompletion> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/ai/completions', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: input.prompt,
      prompt_id: input.promptId ?? 'nx.generic.assist',
      locale: input.locale ?? 'pt-BR',
      conversation_id: input.conversationId,
      messages: input.messages,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & AiCompletion;
  if (!res.ok || !body.answer) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export type AiStreamHandlers = {
  onMeta?: (meta: {
    conversation_id: string;
    title?: string;
    room?: string;
    stream_id?: string;
  }) => void;
  onToken?: (text: string) => void;
};

/** SSE completion — falls back to non-stream completeAi on non-SSE error body. */
export async function completeAiStream(
  input: {
    prompt: string;
    promptId?: string;
    locale?: string;
    conversationId?: string;
  },
  handlers: AiStreamHandlers = {},
): Promise<AiCompletion> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/ai/completions/stream', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: input.prompt,
      prompt_id: input.promptId ?? 'nx.generic.assist',
      locale: input.locale ?? 'pt-BR',
      conversation_id: input.conversationId,
    }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
    const body = (await parseJson(res)) as ApiErrorBody & AiCompletion;
    if (res.ok && body.answer) return body;
    throw new ApiError(res.status || 502, body);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let donePayload: AiCompletion | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';
    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let event = 'message';
      const dataLines: string[] = [];
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
      }
      if (!dataLines.length) continue;
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (event === 'meta') {
        handlers.onMeta?.({
          conversation_id: String(data.conversation_id ?? ''),
          title: data.title ? String(data.title) : undefined,
          room: data.room ? String(data.room) : undefined,
          stream_id: data.stream_id ? String(data.stream_id) : undefined,
        });
      } else if (event === 'token' && typeof data.text === 'string') {
        handlers.onToken?.(data.text);
      } else if (event === 'done') {
        donePayload = data as unknown as AiCompletion;
      } else if (event === 'error') {
        throw new ApiError(502, data as ApiErrorBody);
      }
    }
  }

  if (!donePayload || typeof donePayload.answer !== 'string' || !donePayload.answer) {
    throw new ApiError(502, {
      message: 'Stream ended without answer.',
      error: 'STREAM_INCOMPLETE',
    });
  }
  return donePayload;
}

export type AiConversationMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: number;
};

export type AiConversation = {
  id: string;
  title: string;
  prompt_id: string;
  title_manual: boolean;
  created_at: number;
  updated_at: number;
  preview: string | null;
  message_count: number;
  messages?: AiConversationMessage[];
};

export async function listAiConversations(options?: {
  includeMessages?: boolean;
}): Promise<AiConversation[]> {
  const { token, tenantId } = await authTenant();
  const qs = options?.includeMessages ? '?include_messages=1' : '';
  const res = await fetch(`/api/ai/conversations${qs}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: AiConversation[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export async function getAiConversation(
  id: string,
): Promise<AiConversation> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(id)}`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & AiConversation;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function createAiConversation(input?: {
  id?: string;
  title?: string;
  promptId?: string;
  titleManual?: boolean;
  messages?: Array<{
    id?: string;
    role: 'user' | 'assistant';
    content: string;
    created_at?: number;
  }>;
}): Promise<AiConversation> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/ai/conversations', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: input?.id,
      title: input?.title,
      prompt_id: input?.promptId,
      title_manual: input?.titleManual,
      messages: input?.messages,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & AiConversation;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function patchAiConversation(
  id: string,
  input: { title?: string; promptId?: string },
): Promise<AiConversation> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: input.title,
      prompt_id: input.promptId,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & AiConversation;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function deleteAiConversation(id: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok && res.status !== 204) {
    const body = (await parseJson(res)) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
}

export async function importAiConversations(
  conversations: Array<{
    id?: string;
    title?: string;
    prompt_id?: string;
    title_manual?: boolean;
    messages?: Array<{
      id?: string;
      role: 'user' | 'assistant';
      content: string;
      created_at?: number;
    }>;
  }>,
): Promise<AiConversation[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/ai/conversations/import', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ conversations }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: AiConversation[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export async function suggestTicketReply(
  prompt: string,
  locale?: string,
): Promise<AiCompletion> {
  return completeAi({
    prompt,
    promptId: 'nx.tickets.suggest_reply',
    locale,
  });
}

export type DemoTicketSeed = {
  subject: string;
  description: string;
  theme: TicketTheme;
};

/** Seeds distintos por tenant (RN-TI-001 demo operacional). */
export function demoTicketSeedsForSlug(slug?: string | null): DemoTicketSeed[] {
  const partner = (slug ?? '').toLowerCase().includes('partner');
  if (partner) {
    return [
      {
        subject: 'Canal Sul — onboarding lento',
        description: 'Parceiro reporta demora no kickoff comercial.',
        theme: 'onboarding',
      },
      {
        subject: 'Parceiro sem acesso ao portal',
        description: 'Usuário do canal não consegue autenticar no portal.',
        theme: 'technical',
      },
      {
        subject: 'Disputa de comissão Q2',
        description: 'Divergência nos valores de comissão do trimestre.',
        theme: 'billing',
      },
    ];
  }
  return [
    {
      subject: 'POS fora do ar — loja Aurora',
      description: 'Terminais sem rede desde 09:40. Impacto em caixa.',
      theme: 'technical',
    },
    {
      subject: 'Falha na emissão de boleto',
      description: 'Retorno 422 no gateway ao gerar boleto de renovação.',
      theme: 'billing',
    },
    {
      subject: 'Integração ERP timeout',
      description: 'Sync de pedidos estoura após 30s no conector.',
      theme: 'technical',
    },
  ];
}

/** @deprecated use demoTicketSeedsForSlug */
export function demoTicketSubjectsForSlug(slug?: string | null): string[] {
  return demoTicketSeedsForSlug(slug).map((s) => s.subject);
}

/**
 * Se a fila do tenant estiver vazia, cria tickets de exemplo (persistidos no TI).
 * Idempotente por aba via sessionStorage.
 */
export async function ensureDemoTicketsForTenant(slug?: string | null): Promise<TicketRow[]> {
  const tenantId = getTenantId();
  if (!tenantId) {
    throw new ApiError(400, { message: 'Missing tenant id.', error: 'TENANT_REQUIRED' });
  }
  const flagKey = `nx-tickets-seeded:${tenantId}`;
  const flag =
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(flagKey) : null;

  if (flag === '1') {
    return fetchTickets();
  }
  if (flag === 'pending') {
    await new Promise((r) => setTimeout(r, 400));
    return fetchTickets();
  }

  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(flagKey, 'pending');
  }

  try {
    const existing = await fetchTickets();
    if (existing.length > 0) {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(flagKey, '1');
      }
      return existing;
    }
    for (const seed of demoTicketSeedsForSlug(slug)) {
      await createTicket(seed);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(flagKey, '1');
    }
    return fetchTickets();
  } catch (err) {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(flagKey);
    }
    throw err;
  }
}

export { analyticsBase, billingBase, coreBase, ticketIntelligenceBase, newCorrelationId, ssoHeaders };

export type KnowledgeHit = {
  id: string;
  title: string;
  excerpt: string;
};

export type KnowledgeCitation = {
  chunk_id: string;
  doc_id: string;
  title: string;
  excerpt: string;
  version: number;
  score: number;
  lexical_score?: number;
  semantic_stub_score?: number;
  graph_score?: number;
};

export type KnowledgeContextPack = {
  query: string;
  empty: boolean;
  text: string;
  citation_count: number;
  truncated: boolean;
};

export type KnowledgeAskResult = {
  query: string;
  mode: string;
  backend: string;
  citations: KnowledgeCitation[];
  context_pack: KnowledgeContextPack;
};

export type KnowledgeIngestResult = {
  id: string;
  title: string;
  approved?: boolean;
  backend?: string;
  version?: number;
  chunk_count?: number;
  scope?: 'tenant' | 'platform';
  tenant_ids?: string[];
  documents?: Array<{ id: string; tenant_id: string; title: string }>;
};

export type KnowledgeDocSummary = {
  id: string;
  title: string;
  approved: boolean;
  expires_at: string | null;
  created_at: string;
  version: number;
  /** Default false — hidden from plain members unless the uploader opted in. */
  visible_to_users?: boolean;
};

export async function searchKnowledge(query: string): Promise<{
  query: string;
  backend: string;
  data: KnowledgeHit[];
}> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/knowledge', window.location.origin);
  url.searchParams.set('q', query);
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    query?: string;
    backend?: string;
    data?: KnowledgeHit[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    query: body.query ?? query,
    backend: body.backend ?? 'unknown',
    data: body.data ?? [],
  };
}

/** Ask the knowledge agent (retrieve + context_pack). Prefer over searchKnowledge. */
export async function askKnowledgeAgent(
  query: string,
  limit = 8,
): Promise<KnowledgeAskResult> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/knowledge/context', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, limit }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    query?: string;
    mode?: string;
    backend?: string;
    citations?: KnowledgeCitation[];
    context_pack?: KnowledgeContextPack;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    query: body.query ?? query,
    mode: body.mode ?? 'unknown',
    backend: body.backend ?? 'unknown',
    citations: body.citations ?? [],
    context_pack: body.context_pack ?? {
      query,
      empty: true,
      text: '',
      citation_count: 0,
      truncated: false,
    },
  };
}

export async function ingestKnowledgeDocument(input: {
  title: string;
  body: string;
  approved?: boolean;
  visibleToUsers?: boolean;
  /** KI-02 — default tenant; platform requires platform.super + tenantIds. */
  scope?: 'tenant' | 'platform';
  tenantIds?: string[];
}): Promise<KnowledgeIngestResult> {
  const { token, tenantId } = await authTenant();
  const scope = input.scope ?? 'tenant';
  const payload: Record<string, unknown> = {
    title: input.title,
    body: input.body,
    approved: input.approved,
    visible_to_users: input.visibleToUsers,
    scope,
  };
  if (scope === 'platform' && input.tenantIds?.length) {
    payload.tenant_ids = input.tenantIds;
  }
  const res = await fetch('/api/knowledge', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const body = (await parseJson(res)) as ApiErrorBody & KnowledgeIngestResult;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

/** Lista metadados dos documentos indexados do tenant (ADR-NX-019). */
export async function listKnowledgeDocuments(
  limit = 50,
): Promise<{ backend: string; data: KnowledgeDocSummary[] }> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/knowledge/documents', window.location.origin);
  url.searchParams.set('limit', String(limit));
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    backend?: string;
    data?: KnowledgeDocSummary[];
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    backend: body.backend ?? 'unknown',
    data: body.data ?? [],
  };
}

export type WorkflowCondition = {
  field: string;
  op: string;
  value: string;
};

export type WorkflowAction = {
  type: string;
  channel?: string;
};

export type WorkflowRule = {
  id: string;
  name?: string;
  enabled?: boolean;
  when: string;
  then: string;
  else?: string;
  when_all?: WorkflowCondition[];
  then_actions?: WorkflowAction[];
  else_actions?: WorkflowAction[];
};

export type WorkflowCatalog = {
  fields: string[];
  ops: string[];
  actions: string[];
  channels: string[];
};

export type WorkflowExecution = {
  id: string;
  rule_id: string;
  tenant_id: string;
  status: string;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

export async function fetchWorkflowRules(): Promise<WorkflowRule[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/workflows?resource=rules', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<WorkflowRule>(body);
}

export async function fetchWorkflowCatalog(): Promise<WorkflowCatalog> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/workflows?resource=catalog', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & { data?: WorkflowCatalog };
  if (!res.ok || !body.data) {
    throw new ApiError(res.status, body);
  }
  return body.data;
}

export async function createWorkflowRule(input: {
  id?: string;
  name: string;
  enabled?: boolean;
  when_all: WorkflowCondition[];
  then_actions: WorkflowAction[];
  else_actions?: WorkflowAction[];
}): Promise<WorkflowRule> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/workflows?resource=rules', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & WorkflowRule;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updateWorkflowRule(
  id: string,
  patch: {
    name?: string;
    enabled?: boolean;
    when_all?: WorkflowCondition[];
    then_actions?: WorkflowAction[];
    else_actions?: WorkflowAction[];
  },
): Promise<WorkflowRule> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/workflows?resource=rules&id=${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    },
  );
  const body = (await parseJson(res)) as ApiErrorBody & WorkflowRule;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function deleteWorkflowRule(id: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(
    `/api/workflows?resource=rules&id=${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    },
  );
  if (!res.ok && res.status !== 204) {
    const body = (await parseJson(res)) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
}

export async function fetchWorkflowExecutions(): Promise<WorkflowExecution[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/workflows?resource=executions', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<WorkflowExecution>(body);
}

export async function runWorkflowExecution(
  ruleId: string,
  input: Record<string, unknown> = {},
): Promise<WorkflowExecution> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/workflows', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ rule_id: ruleId, input }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & WorkflowExecution;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export type AlertPriority = "low" | "normal" | "high" | "critical";

export type AlertRow = {
  id: string;
  tenant_id: string;
  sender_user_id: string;
  title: string;
  body: string;
  priority: AlertPriority;
  recipient_user_ids: string[];
  scheduled_at: number | null;
  dispatched_at: number | null;
  created_at: number;
};

export type PendingAlert = {
  receipt_id: string;
  alert_id: string;
  title: string;
  body: string;
  priority: AlertPriority;
  color: string;
  sender_user_id: string;
  created_at: number;
  delivered_at: number;
};

export async function createAlert(input: {
  title: string;
  body: string;
  priority: AlertPriority;
  audience: "tenant" | "role";
  role?: string;
  scheduledAt?: string | null;
}): Promise<AlertRow> {
  const { token, tenantId } = await authTenant();
  const res = await fetch("/api/alerts", {
    method: "POST",
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: input.title,
      body: input.body,
      priority: input.priority,
      audience: input.audience,
      role: input.role,
      scheduled_at: input.scheduledAt ?? null,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & AlertRow;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function fetchAlertsSent(): Promise<AlertRow[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch("/api/alerts", {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<AlertRow>(body);
}

export async function fetchAlertsPending(): Promise<PendingAlert[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch("/api/alerts/pending", {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<PendingAlert>(body);
}

export async function acknowledgeAlert(receiptId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/alerts/${encodeURIComponent(receiptId)}/acknowledge`, {
    method: "POST",
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export type NotificationOutboxRow = {
  id: string;
  channel: string;
  template: string;
  correlation_id: string;
  status: string;
  created_at: number;
  published_at: number | null;
  error: string | null;
};

export async function fetchNotificationOutbox(): Promise<{
  data: NotificationOutboxRow[];
  counts: Record<string, number>;
  rabbitmq_connected: boolean;
}> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/notifications', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: NotificationOutboxRow[];
    counts?: Record<string, number>;
    rabbitmq_connected?: boolean;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    data: body.data ?? [],
    counts: body.counts ?? {},
    rabbitmq_connected: Boolean(body.rabbitmq_connected),
  };
}

export async function enqueueNotification(input: {
  channel?: 'email' | 'sms' | 'push';
  template?: string;
  idempotencyKey?: string;
}): Promise<{ id: string; status: string; channel: string; template: string }> {
  const { token, tenantId } = await authTenant();
  const headers: Record<string, string> = {
    ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
    'Content-Type': 'application/json',
  };
  if (input.idempotencyKey) {
    headers['Idempotency-Key'] = input.idempotencyKey;
  }
  const res = await fetch('/api/notifications', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      channel: input.channel ?? 'email',
      template: input.template ?? 'generic',
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    id?: string;
    status?: string;
    channel?: string;
    template?: string;
  };
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return {
    id: body.id,
    status: body.status ?? 'pending',
    channel: body.channel ?? 'email',
    template: body.template ?? 'generic',
  };
}

export type NotificationDeliveredRow = {
  id: string;
  outbox_id: string;
  channel: string;
  template: string;
  correlation_id: string;
  delivered_at: number;
};

export async function fetchNotificationDelivered(
  limit = 40,
): Promise<{ data: NotificationDeliveredRow[]; sink: string }> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/notifications/delivered', window.location.origin);
  url.searchParams.set('limit', String(limit));
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: NotificationDeliveredRow[];
    sink?: string;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    data: body.data ?? [],
    sink: body.sink ?? 'unknown',
  };
}

export type ChatMessage = {
  id: string;
  tenant_id: string;
  from_user_id: string;
  to_user_id: string;
  body: string;
  outbox_id: string | null;
  created_at: number;
};

export async function fetchChatMessages(peerUserId: number | string): Promise<{
  peer_user_id: string;
  data: ChatMessage[];
  unread_conversations?: number;
}> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/chat', window.location.origin);
  url.searchParams.set('peer_user_id', String(peerUserId));
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    peer_user_id?: string;
    data?: ChatMessage[];
    unread_conversations?: number;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    peer_user_id: body.peer_user_id ?? String(peerUserId),
    data: body.data ?? [],
    unread_conversations: body.unread_conversations,
  };
}

export async function sendChatMessage(input: {
  toUserId?: number | string;
  body: string;
  audience?: 'direct' | 'tenant' | 'role' | 'tag' | 'system';
  role?: 'owner' | 'admin' | 'member' | 'agent';
  tag?: 'support' | 'billing' | 'ops' | 'vip' | 'engineering';
}): Promise<{
  message: ChatMessage;
  notification: { id: string; status: string };
  count?: number;
  batch_id?: string;
}> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to_user_id: input.toUserId,
      body: input.body,
      audience: input.audience ?? 'direct',
      role: input.role,
      tag: input.tag,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    message?: ChatMessage;
    notification?: { id?: string; status?: string };
    count?: number;
    batch_id?: string;
  };
  if (!res.ok || !body.message) {
    throw new ApiError(res.status, body);
  }
  return {
    message: body.message,
    notification: {
      id: body.notification?.id ?? '',
      status: body.notification?.status ?? 'pending',
    },
    count: body.count,
    batch_id: body.batch_id,
  };
}

export type ChatInboxItem = {
  peer_user_id: string;
  last_body: string;
  last_at: number;
  unread: number;
};

export async function fetchChatInbox(): Promise<{
  data: ChatInboxItem[];
  unread_conversations: number;
  badge: string | null;
}> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/chat/inbox', {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: ChatInboxItem[];
    unread_conversations?: number;
    badge?: string | null;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return {
    data: body.data ?? [],
    unread_conversations: body.unread_conversations ?? 0,
    badge: body.badge ?? null,
  };
}

export type DirectoryPerson = {
  user_id: number;
  email?: string | null;
  name?: string | null;
  role?: string;
  tenant_id?: string;
  tenant_name?: string | null;
  status?: string;
  tags?: string[];
  attrs?: {
    platform_super?: boolean;
    diagnostics?: boolean;
  };
};

export async function fetchChatDirectory(
  scope: 'tenant' | 'platform' = 'tenant',
): Promise<DirectoryPerson[]> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/directory', window.location.origin);
  if (scope === 'platform') url.searchParams.set('scope', 'platform');
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & { data?: DirectoryPerson[] };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export type PresenceStatus = 'available' | 'busy' | 'away' | 'unavailable';

export async function fetchPresence(
  userIds: Array<string | number>,
): Promise<Array<{ user_id: string; status: PresenceStatus; last_seen_at: number | null }>> {
  const { token, tenantId } = await authTenant();
  const url = new URL('/api/presence', window.location.origin);
  url.searchParams.set('user_ids', userIds.map(String).join(','));
  const res = await fetch(url.pathname + url.search, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    data?: Array<{ user_id: string; status: PresenceStatus; last_seen_at: number | null }>;
  };
  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body.data ?? [];
}

export async function sendPresenceHeartbeat(input: {
  activity: boolean;
  manualBusy?: boolean;
  preferredStatus?: 'available' | 'busy' | 'away' | 'unavailable';
}): Promise<{
  status: PresenceStatus;
  manual_busy?: boolean;
  preferred_status?: string | null;
}> {
  const { token, tenantId } = await authTenant();
  const res = await fetch('/api/presence', {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      activity: input.activity,
      manual_busy: input.manualBusy,
      preferred_status: input.preferredStatus,
    }),
  });
  const body = (await parseJson(res)) as ApiErrorBody & {
    status?: PresenceStatus;
    manual_busy?: boolean;
    preferred_status?: string | null;
  };
  if (!res.ok || !body.status) {
    throw new ApiError(res.status, body);
  }
  return {
    status: body.status,
    manual_busy: body.manual_busy,
    preferred_status: body.preferred_status,
  };
}

export async function fetchCxAccounts(): Promise<CxAccount[]> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/cx/accounts`, {
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  const body = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(res.status, body as ApiErrorBody);
  }
  return unwrapList<CxAccount>(body);
}

export async function createCxAccount(input: CxAccountInput): Promise<CxAccount> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/cx/accounts`, {
    method: 'POST',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const body = (await parseJson(res)) as ApiErrorBody & CxAccount;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function updateCxAccount(
  accountId: string,
  patch: Partial<CxAccountInput>,
): Promise<CxAccount> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/cx/accounts/${encodeURIComponent(accountId)}`, {
    method: 'PATCH',
    headers: {
      ...ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(patch),
  });
  const body = (await parseJson(res)) as ApiErrorBody & CxAccount;
  if (!res.ok || !body.id) {
    throw new ApiError(res.status, body);
  }
  return body;
}

export async function deleteCxAccount(accountId: string): Promise<void> {
  const { token, tenantId } = await authTenant();
  const res = await fetch(`/api/cx/accounts/${encodeURIComponent(accountId)}`, {
    method: 'DELETE',
    headers: ssoHeaders({ token, tenantId, correlationId: newCorrelationId() }),
  });
  if (!res.ok && res.status !== 204) {
    throw new ApiError(res.status, (await parseJson(res)) as ApiErrorBody);
  }
}

export function demoCxAccountsForSlug(slug?: string | null): CxAccountInput[] {
  const partner = (slug ?? '').toLowerCase().includes('partner');
  if (partner) {
    return [
      {
        name: 'Canal Sul Distrib.',
        segment: 'enterprise',
        channel: 'partner',
        mrr_minor: 2_850_000,
        owner: 'Beatriz K.',
        touches: 9,
        primary_contact_email: 'ops@canalsul.example',
      },
      {
        name: 'Loja Parceira 12',
        segment: 'smb',
        channel: 'partner',
        mrr_minor: 540_000,
        owner: 'Rafael T.',
        touches: 4,
        primary_contact_email: 'loja12@parceiro.example',
      },
    ];
  }
  return [
    {
      name: 'Aurora Retail',
      segment: 'enterprise',
      channel: 'direct',
      mrr_minor: 4_280_000,
      owner: 'Ana R.',
      touches: 14,
      primary_contact_email: 'cs@aurora.example',
    },
    {
      name: 'Campo Verde Coop',
      segment: 'smb',
      channel: 'partner',
      mrr_minor: 890_000,
      owner: 'Luis M.',
      touches: 6,
      primary_contact_email: 'contato@campoverde.example',
    },
    {
      name: 'Studio Pixel',
      segment: 'smb',
      channel: 'direct',
      mrr_minor: 420_000,
      owner: 'Carla P.',
      touches: 2,
      primary_contact_email: null,
    },
  ];
}

export async function ensureDemoCxAccountsForTenant(
  slug?: string | null,
): Promise<CxAccount[]> {
  const tenantId = getTenantId();
  if (!tenantId) {
    throw new ApiError(400, { message: 'Missing tenant id.', error: 'TENANT_REQUIRED' });
  }
  const flagKey = `nx-cx-seeded:${tenantId}`;
  const flag =
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(flagKey) : null;
  if (flag === '1') return fetchCxAccounts();
  if (flag === 'pending') {
    await new Promise((r) => setTimeout(r, 400));
    return fetchCxAccounts();
  }
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(flagKey, 'pending');
  }
  try {
    const existing = await fetchCxAccounts();
    if (existing.length > 0) {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(flagKey, '1');
      return existing;
    }
    for (const seed of demoCxAccountsForSlug(slug)) {
      await createCxAccount(seed);
    }
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(flagKey, '1');
    return fetchCxAccounts();
  } catch (err) {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(flagKey);
    // Seed/create failure must not hide a healthy list (empty or partial).
    try {
      return await fetchCxAccounts();
    } catch {
      throw err;
    }
  }
}
