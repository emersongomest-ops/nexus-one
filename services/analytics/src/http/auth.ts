import type { FastifyInstance, FastifyRequest } from 'fastify';

export type AuthPrincipal = {
  userId: number;
  tenantId: string;
  role: string;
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
  return { userId, tenantId, role };
}

/** SSO: same Core Bearer — ADR-NX-008 §5 / SSO_SINGLE_LOGIN.md */
async function resolveIntrospect(request: FastifyRequest): Promise<AuthPrincipal> {
  const url = request.server.config.coreIntrospectUrl;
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

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: auth,
        'X-Tenant-Id': tenantId,
        'X-Correlation-Id': request.correlationId,
      },
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    const err = new Error('Core introspect unreachable.') as Error & {
      statusCode: number;
      code: string;
    };
    err.statusCode = 502;
    err.code = 'INTROSPECT_UNREACHABLE';
    throw err;
  }

  if (response.status === 401 || response.status === 403) {
    throw unauthorized('Token rejected by Core introspect.', 'UNAUTHENTICATED');
  }
  if (!response.ok) {
    const err = new Error('Core introspect failed.') as Error & { statusCode: number; code: string };
    err.statusCode = 502;
    err.code = 'INTROSPECT_FAILED';
    throw err;
  }

  const body = (await response.json()) as { user_id?: number; role?: string };
  if (!body.user_id || !Number.isInteger(body.user_id)) {
    throw unauthorized('Introspect payload missing user_id.', 'UNAUTHENTICATED');
  }

  return {
    userId: body.user_id,
    tenantId,
    role: (body.role ?? 'member').toLowerCase(),
  };
}

function isPublicPath(url: string): boolean {
  const path = url.split('?')[0] ?? url;
  return path === '/health' || path === '/up' || path === '/metrics';
}

export function registerAuth(app: FastifyInstance): void {
  app.decorateRequest('principal', undefined);

  app.addHook('preHandler', async (request) => {
    if (isPublicPath(request.url)) {
      return;
    }
    request.principal =
      app.config.authMode === 'introspect'
        ? await resolveIntrospect(request)
        : await resolveDev(request);
  });
}
