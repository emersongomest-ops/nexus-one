import type { FastifyInstance } from 'fastify';

const DEFAULT_ORIGINS = 'http://localhost:3000,http://localhost:3002';

export function parseAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.CORS_ALLOWED_ORIGINS || env.FRONTEND_URL || DEFAULT_ORIGINS;
  return [
    ...new Set(
      String(raw)
        .split(',')
        .map((origin) => origin.trim().replace(/\/$/, ''))
        .filter(Boolean),
    ),
  ];
}

/**
 * Browser SPA → satélites (Bearer). OPTIONS sem auth; ACAO só para allowlist.
 */
export function registerBrowserCors(app: FastifyInstance, allowedOrigins: string[]): void {
  app.addHook('onRequest', async (request, reply) => {
    const origin = (request.headers.origin as string | undefined)?.trim();
    if (origin && allowedOrigins.includes(origin)) {
      reply.header('Access-Control-Allow-Origin', origin);
      reply.header('Vary', 'Origin');
      reply.header(
        'Access-Control-Allow-Methods',
        'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      );
      reply.header(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type, Accept, X-Tenant-Id, X-Tenant-Slug, X-Correlation-Id, X-User-Id, X-Tenant-Role, Idempotency-Key',
      );
      reply.header('Access-Control-Expose-Headers', 'X-Correlation-Id, X-Service');
      reply.header('Access-Control-Max-Age', '600');
    }

    if (request.method === 'OPTIONS') {
      return reply.code(204).send();
    }
  });
}
