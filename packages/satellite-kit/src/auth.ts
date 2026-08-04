import type { FastifyInstance, FastifyRequest } from 'fastify';
import { IntrospectGate } from './introspectGate.js';

export type AuthPrincipal = {
  userId: number;
  tenantId: string;
  role: string;
  /** ADR-NX-011 / KI-02 — platform.super may publish cross-tenant knowledge. */
  platformSuper?: boolean;
  /**
   * B3 R5-01 — allowlist from the active membership's permission_profile, as returned by
   * Core's `/api/v1/me`. `undefined` means no profile is assigned (legacy role-only gating,
   * backward compat); an array (possibly empty) means the profile's capabilities are the
   * final word on top of the role ceiling. See {@link hasCapability}.
   */
  capabilities?: string[];
};

/**
 * B3 R5-01 — real per-capability gate on top of (never instead of) a satellite's existing
 * role check. `capabilities === undefined` (no permission_profile assigned on the active
 * membership) keeps legacy role-only behavior; an assigned profile (even an empty array)
 * must explicitly list `required`. Mirrors `App\Support\Authz\MembershipCapabilityChecker`
 * on the Core side — keep both in sync if the enforcement model changes.
 */
export function hasCapability(capabilities: string[] | undefined, required: string): boolean {
  return capabilities === undefined || capabilities.includes(required);
}

export type SatelliteAuthConfig = {
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
};

declare module 'fastify' {
  interface FastifyRequest {
    principal?: AuthPrincipal;
  }
}

function unauthorized(message: string, code: string) {
  const err = new Error(message) as Error & { statusCode: number; code: string };
  err.statusCode = 401;
  err.code = code;
  return err;
}

function badRequest(message: string, code: string) {
  const err = new Error(message) as Error & { statusCode: number; code: string };
  err.statusCode = 400;
  err.code = code;
  return err;
}

async function resolveDev(request: FastifyRequest): Promise<AuthPrincipal> {
  const auth = request.headers.authorization;
  if (!auth?.startsWith('Bearer ') || auth.slice(7).trim() === '') {
    throw unauthorized('Bearer token required.', 'UNAUTHENTICATED');
  }
  const tenantId = (request.headers['x-tenant-id'] as string | undefined)?.trim();
  if (!tenantId) {
    throw badRequest('X-Tenant-Id header required.', 'TENANT_REQUIRED');
  }
  const userId = Number((request.headers['x-user-id'] as string | undefined)?.trim());
  if (!Number.isInteger(userId) || userId < 1) {
    throw unauthorized('X-User-Id required in NEXUS_AUTH_MODE=dev.', 'UNAUTHENTICATED');
  }
  const role = ((request.headers['x-tenant-role'] as string | undefined) ?? 'member').toLowerCase();
  const superRaw = (
    (request.headers['x-platform-super'] as string | undefined) ?? ''
  ).toLowerCase();
  const platformSuper = superRaw === '1' || superRaw === 'true' || superRaw === 'yes';
  // Dev-mode capability simulation (tests only — real capabilities always come from Core's
  // /api/v1/me via resolveIntrospect below). Header absent → undefined (no profile assigned,
  // role-only). Header present (even empty string) → explicit array, possibly empty.
  const capabilitiesHeader = request.headers['x-tenant-capabilities'] as string | undefined;
  const capabilities =
    capabilitiesHeader === undefined
      ? undefined
      : capabilitiesHeader
          .split(',')
          .map((c) => c.trim())
          .filter((c) => c.length > 0);
  return { userId, tenantId, role, platformSuper, capabilities };
}

const introspectGate = new IntrospectGate();

async function resolveIntrospect(
  request: FastifyRequest,
  config: SatelliteAuthConfig,
): Promise<AuthPrincipal> {
  const url = config.coreIntrospectUrl;
  if (!url) {
    throw unauthorized('CORE_INTROSPECT_URL not configured.', 'AUTH_MISCONFIGURED');
  }
  const auth = request.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    throw unauthorized('Bearer token required.', 'UNAUTHENTICATED');
  }
  const tenantId = (request.headers['x-tenant-id'] as string | undefined)?.trim();
  if (!tenantId) {
    throw badRequest('X-Tenant-Id header required.', 'TENANT_REQUIRED');
  }

  try {
    const result = await introspectGate.resolve({
      url,
      authorization: auth,
      tenantId,
      correlationId: request.correlationId,
    });
    return {
      userId: result.userId,
      tenantId,
      role: result.role,
      platformSuper: result.platformSuper,
      capabilities: result.capabilities,
    };
  } catch (e) {
    const err = e as Error & { statusCode?: number; code?: string };
    if (err.statusCode && err.code) {
      throw err;
    }
    throw unauthorized('Token rejected by Core introspect.', 'UNAUTHENTICATED');
  }
}

function isPublicPath(url: string): boolean {
  const path = url.split('?')[0] ?? url;
  return (
    path === '/health' ||
    path === '/up' ||
    path === '/metrics' ||
    // Internal service bridges verify X-Nexus-Internal-Token themselves (ADR-NX-029).
    path.startsWith('/api/v1/internal/')
  );
}

export function registerAuth(app: FastifyInstance, config: SatelliteAuthConfig): void {
  app.decorateRequest('principal', undefined);

  app.addHook('preHandler', async (request) => {
    if (request.method === 'OPTIONS' || isPublicPath(request.url)) {
      return;
    }
    request.principal =
      config.authMode === 'introspect'
        ? await resolveIntrospect(request, config)
        : await resolveDev(request);
  });
}

export function __resetIntrospectGateForTests(): void {
  introspectGate.invalidate();
}
