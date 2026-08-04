import type { FastifyInstance, FastifyRequest } from 'fastify';
import { IntrospectGate } from './resilience/introspectGate.js';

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

async function resolveDevPrincipal(request: FastifyRequest): Promise<AuthPrincipal> {
  const auth = request.headers.authorization;
  if (!auth?.startsWith('Bearer ') || auth.slice(7).trim() === '') {
    throw unauthorized('Bearer token required.', 'UNAUTHENTICATED');
  }

  const tenantId = (request.headers['x-tenant-id'] as string | undefined)?.trim();
  if (!tenantId) {
    throw badRequest('X-Tenant-Id header required.', 'TENANT_REQUIRED');
  }

  const userRaw = (request.headers['x-user-id'] as string | undefined)?.trim();
  const userId = Number(userRaw);
  if (!Number.isInteger(userId) || userId < 1) {
    throw unauthorized('X-User-Id required in NEXUS_AUTH_MODE=dev.', 'UNAUTHENTICATED');
  }

  const role = ((request.headers['x-tenant-role'] as string | undefined) ?? 'member')
    .trim()
    .toLowerCase() || 'member';

  return { userId, tenantId, role };
}

const introspectGate = new IntrospectGate();

async function resolveIntrospectPrincipal(request: FastifyRequest): Promise<AuthPrincipal> {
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

  try {
    const result = await introspectGate.resolve({
      url,
      authorization: auth,
      tenantId,
      correlationId: request.correlationId,
    });
    return { userId: result.userId, tenantId, role: result.role };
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

export function registerAuth(app: FastifyInstance): void {
  app.decorateRequest('principal', undefined);

  app.addHook('preHandler', async (request) => {
    if (request.method === 'OPTIONS' || isPublicPath(request.url)) {
      return;
    }

    request.principal =
      app.config.authMode === 'introspect'
        ? await resolveIntrospectPrincipal(request)
        : await resolveDevPrincipal(request);
  });
}

/** Test seam */
export function __resetIntrospectGateForTests(): void {
  introspectGate.invalidate();
}
