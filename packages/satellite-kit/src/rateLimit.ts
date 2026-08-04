/**
 * Security review P1/P2 — several routes (AI Gateway completions/streaming, BFF probes) had no
 * rate limiting at all: any authenticated caller could generate unbounded external API cost or
 * hammer every satellite's /health in parallel. This is a small in-process fixed-window limiter
 * and a bounded concurrency gate — no new npm dependency, framework-agnostic (works the same in
 * Fastify satellites and the Next.js BFF).
 *
 * In-process only: fine for a single-instance lab/small deployment. A horizontally-scaled
 * production deployment would need a shared store (Redis) — noted as a follow-up, not a blocker
 * for closing this finding.
 */
export class FixedWindowLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly windowMs: number,
    private readonly max: number,
  ) {}

  /** Returns true if the call is allowed, false if the key is over quota for this window. */
  tryAcquire(key: string): boolean {
    const now = Date.now();
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.max) {
      return false;
    }
    entry.count += 1;
    return true;
  }

  /** Seconds until the given key's window resets — for a Retry-After header. */
  retryAfterSeconds(key: string): number {
    const entry = this.hits.get(key);
    if (!entry) return 0;
    return Math.max(0, Math.ceil((entry.resetAt - Date.now()) / 1000));
  }

  /** Periodic cleanup so the map doesn't grow unbounded across many distinct keys/tenants. */
  sweep(): void {
    const now = Date.now();
    for (const [key, entry] of this.hits) {
      if (entry.resetAt <= now) this.hits.delete(key);
    }
  }
}

/** Bounded concurrency gate — caps how many expensive operations run at once. */
export class ConcurrencyLimiter {
  private inFlight = 0;

  constructor(private readonly max: number) {}

  get current(): number {
    return this.inFlight;
  }

  tryEnter(): boolean {
    if (this.inFlight >= this.max) return false;
    this.inFlight += 1;
    return true;
  }

  leave(): void {
    this.inFlight = Math.max(0, this.inFlight - 1);
  }
}
