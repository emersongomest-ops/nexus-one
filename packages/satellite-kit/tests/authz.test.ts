import { describe, expect, it } from 'vitest';
import { STAFF_ROLES, allowsCapability, requireCapability } from '../src/authz.js';

describe('allowsCapability — role ceiling AND capability (B3 R5-01, centralized R6)', () => {
  it('denies a member even with the capability listed (capabilities never grant a role)', () => {
    expect(allowsCapability({ role: 'member', capabilities: ['tickets.manage'] }, 'tickets.manage')).toBe(
      false,
    );
  });

  it('allows staff with no profile assigned (undefined) — legacy role-only behavior', () => {
    for (const role of STAFF_ROLES) {
      expect(allowsCapability({ role, capabilities: undefined }, 'tickets.manage')).toBe(true);
    }
  });

  it('denies staff whose assigned profile omits the capability', () => {
    expect(allowsCapability({ role: 'admin', capabilities: ['billing.manage'] }, 'tickets.manage')).toBe(
      false,
    );
  });

  it('denies staff whose assigned profile is empty (grants nothing)', () => {
    expect(allowsCapability({ role: 'owner', capabilities: [] }, 'tickets.manage')).toBe(false);
  });

  it('allows staff whose assigned profile lists the capability', () => {
    expect(allowsCapability({ role: 'agent', capabilities: ['tickets.manage'] }, 'tickets.manage')).toBe(
      true,
    );
  });

  it('denies when there is no principal at all (fail-closed)', () => {
    expect(allowsCapability(undefined, 'tickets.manage')).toBe(false);
  });

  it('honors a narrower explicit role list', () => {
    const ownerOnly = ['owner'] as const;
    expect(allowsCapability({ role: 'agent', capabilities: undefined }, 'x', ownerOnly)).toBe(false);
    expect(allowsCapability({ role: 'owner', capabilities: undefined }, 'x', ownerOnly)).toBe(true);
  });
});

describe('requireCapability preHandler', () => {
  function fakeReply() {
    const sent: { status?: number; body?: unknown } = {};
    const reply = {
      status(code: number) {
        sent.status = code;
        return this;
      },
      send(body: unknown) {
        sent.body = body;
        return this;
      },
    };
    return { reply, sent };
  }

  it('passes through (returns undefined, sends nothing) when allowed', async () => {
    const { reply, sent } = fakeReply();
    const gate = requireCapability('tickets.manage');

    const result = await gate(
      { principal: { role: 'admin' }, correlationId: 'c1' } as never,
      reply as never,
    );

    expect(result).toBeUndefined();
    expect(sent.status).toBeUndefined();
  });

  it('replies 403 with the service-supplied message/code and correlation id when denied', async () => {
    const { reply, sent } = fakeReply();
    const gate = requireCapability('tickets.manage', {
      message: 'Only owner/admin/agent may do this.',
      code: 'FORBIDDEN',
    });

    await gate(
      { principal: { role: 'member' }, correlationId: 'c9' } as never,
      reply as never,
    );

    expect(sent.status).toBe(403);
    expect(sent.body).toEqual({
      message: 'Only owner/admin/agent may do this.',
      error: 'FORBIDDEN',
      correlation_id: 'c9',
    });
  });

  it('denies when the auth hook left no principal', async () => {
    const { reply, sent } = fakeReply();
    const gate = requireCapability('tickets.manage');

    await gate({ principal: undefined, correlationId: 'c2' } as never, reply as never);

    expect(sent.status).toBe(403);
  });
});
