import { describe, expect, it, vi } from 'vitest';
// SRP review (R6) — this service no longer forks the gate; it uses the shared kit
// implementation (which additionally propagates platform_super and capabilities).
import { IntrospectGate } from '@nexus-one/satellite-kit';

describe('IntrospectGate', () => {
  it('caches successful introspect within TTL', async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      return new Response(JSON.stringify({ user_id: 7, role: 'owner' }), { status: 200 });
    }) as unknown as typeof fetch;

    const gate = new IntrospectGate({ ttlMs: 60_000, fetchImpl, now: () => 1_000 });
    const a = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten',
      correlationId: 'c1',
    });
    const b = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten',
      correlationId: 'c2',
    });
    expect(a.userId).toBe(7);
    expect(b.userId).toBe(7);
    expect(calls).toBe(1);
  });

  it('opens circuit after consecutive failures', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('down');
    }) as unknown as typeof fetch;

    let now = 0;
    const gate = new IntrospectGate({
      failureThreshold: 3,
      openMs: 10_000,
      fetchImpl,
      now: () => now,
    });

    for (let i = 0; i < 3; i++) {
      await expect(
        gate.resolve({
          url: 'http://core/me',
          authorization: 'Bearer t',
          tenantId: 'ten',
          correlationId: 'c',
        }),
      ).rejects.toMatchObject({ code: 'INTROSPECT_UNREACHABLE' });
    }

    await expect(
      gate.resolve({
        url: 'http://core/me',
        authorization: 'Bearer t',
        tenantId: 'ten',
        correlationId: 'c',
      }),
    ).rejects.toMatchObject({ code: 'INTROSPECT_CIRCUIT_OPEN', statusCode: 503 });
  });

  it('uses AbortSignal timeout budget', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.signal).toBeDefined();
      return new Response(JSON.stringify({ user_id: 1 }), { status: 200 });
    }) as unknown as typeof fetch;

    const gate = new IntrospectGate({ timeoutMs: 1500, fetchImpl });
    await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten',
      correlationId: 'c',
    });
    expect(fetchImpl).toHaveBeenCalled();
  });
});
