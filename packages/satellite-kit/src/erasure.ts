import type { FastifyInstance } from 'fastify';

/**
 * ADR-NX-029 / ADR-NX-033 — shared Core DSAR fan-out target for every satellite.
 * Each service supplies `onErase`, which deletes/anonymizes local PII or confirms
 * there is nothing user-scoped to erase. Token check + envelope are identical so
 * Core (`SatelliteErasureFanout`) treats every satellite uniformly.
 */
export type ErasureResult = Record<string, unknown>;

/** Optional subject hints captured by Core before anonymization (ADR-NX-033). */
export type ErasureContext = {
  email?: string | null;
  name?: string | null;
};

export type RegisterErasureRouteOptions = {
  serviceName: string;
  internalToken: string | null;
  onErase: (
    userId: string,
    ctx: ErasureContext,
  ) => Promise<ErasureResult> | ErasureResult;
};

export function registerErasureRoute(
  app: FastifyInstance,
  options: RegisterErasureRouteOptions,
): void {
  app.post('/api/v1/internal/erasure', async (request, reply) => {
    const expected = options.internalToken ?? '';
    if (!expected) {
      return reply.status(503).send({
        message: 'Internal service token not configured.',
        error: 'INTERNAL_TOKEN_MISSING',
      });
    }
    const provided = String(request.headers['x-nexus-internal-token'] ?? '');
    if (!provided || provided !== expected) {
      return reply.status(401).send({
        message: 'Invalid internal service token.',
        error: 'UNAUTHORIZED',
      });
    }
    const body = request.body as {
      user_id?: string | number;
      email?: string;
      name?: string;
    };
    const userId = String(body?.user_id ?? '').trim();
    if (!userId || userId.length > 64) {
      return reply.status(422).send({
        message: 'user_id is required.',
        error: 'VALIDATION_ERROR',
      });
    }

    const ctx: ErasureContext = {
      email:
        typeof body?.email === 'string' && body.email.trim()
          ? body.email.trim()
          : null,
      name:
        typeof body?.name === 'string' && body.name.trim()
          ? body.name.trim()
          : null,
    };

    const result = await options.onErase(userId, ctx);
    return {
      erased: true,
      service: options.serviceName,
      user_id: userId,
      ...result,
    };
  });
}
