/**
 * Security review P2 (2nd pass) — small in-process fixed-window limiter for BFF route
 * handlers. Mirrors packages/satellite-kit/src/rateLimit.ts; duplicated locally (not imported
 * cross-package) so the Next.js build doesn't pick up the satellite-kit's Fastify dependency
 * for a handful of lines of logic.
 *
 * In-process only: correct for the single Node process this compose manifest runs (`next
 * start`), not for a horizontally-scaled multi-instance deployment — a shared store (Redis)
 * would be needed there. Noted as a follow-up, not a blocker for closing this finding.
 */
export class FixedWindowLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly windowMs: number,
    private readonly max: number,
  ) {}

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

  retryAfterSeconds(key: string): number {
    const entry = this.hits.get(key);
    if (!entry) return 0;
    return Math.max(0, Math.ceil((entry.resetAt - Date.now()) / 1000));
  }
}
