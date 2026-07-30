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
    expect(a).toEqual({ userId: 7, role: 'admin' });
    expect(b).toEqual(a);
    expect(calls).toBe(1);
  });
});
