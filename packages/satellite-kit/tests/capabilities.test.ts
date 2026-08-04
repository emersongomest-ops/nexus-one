import { describe, expect, it } from 'vitest';
import { hasCapability } from '../src/auth.js';
import { IntrospectGate } from '../src/introspectGate.js';

describe('hasCapability (B3 R5-01)', () => {
  it('allows when no profile is assigned (capabilities undefined) — legacy role-only', () => {
    expect(hasCapability(undefined, 'alerts.send')).toBe(true);
  });

  it('denies when a profile is assigned but does not list the capability', () => {
    expect(hasCapability(['tickets.manage'], 'alerts.send')).toBe(false);
  });

  it('denies when a profile is assigned with an empty capability list', () => {
    expect(hasCapability([], 'alerts.send')).toBe(false);
  });

  it('allows when the assigned profile explicitly lists the capability', () => {
    expect(hasCapability(['alerts.send', 'team.manage'], 'alerts.send')).toBe(true);
  });
});

describe('IntrospectGate capabilities propagation (B3 R5-01)', () => {
  it('passes through an array of capabilities from Core /me', async () => {
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ user_id: 5, role: 'admin', capabilities: ['team.manage'] }),
          { status: 200 },
        ),
    });
    const result = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    });
    expect(result.capabilities).toEqual(['team.manage']);
  });

  it('passes through an empty capabilities array (profile assigned, grants nothing)', async () => {
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () =>
        new Response(JSON.stringify({ user_id: 5, role: 'admin', capabilities: [] }), {
          status: 200,
        }),
    });
    const result = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    });
    expect(result.capabilities).toEqual([]);
  });

  it('leaves capabilities undefined when Core /me sends null (no profile assigned)', async () => {
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () =>
        new Response(JSON.stringify({ user_id: 5, role: 'admin', capabilities: null }), {
          status: 200,
        }),
    });
    const result = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    });
    expect(result.capabilities).toBeUndefined();
  });

  it('leaves capabilities undefined when Core /me omits the field entirely', async () => {
    const gate = new IntrospectGate({
      ttlMs: 60_000,
      fetchImpl: async () =>
        new Response(JSON.stringify({ user_id: 5, role: 'admin' }), { status: 200 }),
    });
    const result = await gate.resolve({
      url: 'http://core/me',
      authorization: 'Bearer t',
      tenantId: 'ten-1',
      correlationId: 'c1',
    });
    expect(result.capabilities).toBeUndefined();
  });
});
