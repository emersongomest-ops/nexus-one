import { describe, expect, it } from 'vitest';
import { IntrospectGate } from '../src/introspectGate.js';

describe('IntrospectGate', () => {
  it('caches successful introspect', async () => {
    let calls = 0;
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () => {
        calls += 1;
        return new Response(JSON.stringify({ user_id: 7, role: 'admin' }), { status: 200 });
      },
    });

    const params = {
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    };
    const a = await gate.resolve(params);
    const b = await gate.resolve(params);
    expect(a).toEqual({ userId: 7, role: 'admin', platformSuper: false });
    expect(b).toEqual(a);
    expect(calls).toBe(1);
  });

  it('propagates platform_super from Core /me', async () => {
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ user_id: 1, role: 'owner', platform_super: true }),
          { status: 200 },
        ),
    });
    const result = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    });
    expect(result).toEqual({ userId: 1, role: 'owner', platformSuper: true });
  });
});