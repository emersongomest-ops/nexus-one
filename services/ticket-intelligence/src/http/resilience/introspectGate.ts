/**
 * Introspect gate: timeout curto + cache TTL + circuit breaker (anti cascade / retry storm).
 * Cat. 1 + 7 + 10 — MICRO_PERF_MATRIX.
 */

export type IntrospectResult = {
  userId: number;
  role: string;
};

type CacheEntry = { value: IntrospectResult; expiresAt: number };

export type IntrospectGateOptions = {
  ttlMs?: number;
  timeoutMs?: number;
  failureThreshold?: number;
  openMs?: number;
  now?: () => number;
  fetchImpl?: typeof fetch;
};

export class IntrospectGate {
  private readonly ttlMs: number;
  private readonly timeoutMs: number;
  private readonly failureThreshold: number;
  private readonly openMs: number;
  private readonly now: () => number;
  private readonly fetchImpl: typeof fetch;
  private readonly cache = new Map<string, CacheEntry>();
  private failures = 0;
  private openUntil = 0;

  constructor(options: IntrospectGateOptions = {}) {
    this.ttlMs = options.ttlMs ?? 30_000;
    this.timeoutMs = options.timeoutMs ?? 2_000;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.openMs = options.openMs ?? 15_000;
    this.now = options.now ?? (() => Date.now());
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get circuitOpen(): boolean {
    return this.now() < this.openUntil;
  }

  invalidate(): void {
    this.cache.clear();
    this.failures = 0;
    this.openUntil = 0;
  }

  async resolve(params: {
    url: string;
    authorization: string;
    tenantId: string;
    correlationId: string;
  }): Promise<IntrospectResult> {
    const key = `${params.authorization}\0${params.tenantId}`;
    const hit = this.cache.get(key);
    const t = this.now();
    if (hit && hit.expiresAt > t) {
      return hit.value;
    }

    if (this.circuitOpen) {
      const err = new Error('Introspect circuit open.') as Error & {
        statusCode: number;
        code: string;
      };
      err.statusCode = 503;
      err.code = 'INTROSPECT_CIRCUIT_OPEN';
      throw err;
    }

    let response: Response;
    try {
      response = await this.fetchImpl(params.url, {
        method: 'GET',
        headers: {
          Authorization: params.authorization,
          'X-Tenant-Id': params.tenantId,
          'X-Correlation-Id': params.correlationId,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      this.recordFailure();
      const err = new Error('Core introspect unreachable.') as Error & {
        statusCode: number;
        code: string;
      };
      err.statusCode = 502;
      err.code = 'INTROSPECT_UNREACHABLE';
      throw err;
    }

    if (response.status === 401 || response.status === 403) {
      this.failures = 0;
      const err = new Error('Token rejected by Core introspect.') as Error & {
        statusCode: number;
        code: string;
      };
      err.statusCode = 401;
      err.code = 'UNAUTHENTICATED';
      throw err;
    }

    if (!response.ok) {
      this.recordFailure();
      const err = new Error('Core introspect failed.') as Error & {
        statusCode: number;
        code: string;
      };
      err.statusCode = 502;
      err.code = 'INTROSPECT_FAILED';
      throw err;
    }

    const body = (await response.json()) as { user_id?: number; role?: string };
    if (!body.user_id || !Number.isInteger(body.user_id)) {
      const err = new Error('Introspect payload missing user_id.') as Error & {
        statusCode: number;
        code: string;
      };
      err.statusCode = 401;
      err.code = 'UNAUTHENTICATED';
      throw err;
    }

    this.failures = 0;
    const value: IntrospectResult = {
      userId: body.user_id,
      role: (body.role ?? 'member').toLowerCase(),
    };
    this.cache.set(key, { value, expiresAt: t + this.ttlMs });
    return value;
  }

  private recordFailure(): void {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.openUntil = this.now() + this.openMs;
      this.failures = 0;
    }
  }
}
