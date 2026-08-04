import { describe, expect, it } from 'vitest';
import { canSendAlert } from '../src/alertsAuthz.js';

/**
 * B3 R5-01 — this is the exact gate `POST /api/v1/alerts` in src/index.ts calls (see
 * alertsAuthz.ts docblock). tests/alertsRoutes.test.ts explains why this service has no
 * HTTP-level harness yet (pre-existing gap, out of scope for this fatia) — this file is the
 * closest equivalent to "user WITH role BUT WITHOUT capability -> 403" / "WITH capability ->
 * ok" feature tests for this satellite.
 */
describe('canSendAlert (B3 R5-01)', () => {
  it('denies a role outside owner/admin/agent regardless of capabilities', () => {
    const decision = canSendAlert({ role: 'member', capabilities: ['alerts.send'] });
    expect(decision).toEqual({
      allowed: false,
      reason: 'ROLE',
      message: 'Only owner/admin/agent can send alerts.',
    });
  });

  it('allows owner/admin/agent when no profile is assigned (capabilities undefined) — legacy', () => {
    for (const role of ['owner', 'admin', 'agent']) {
      expect(canSendAlert({ role, capabilities: undefined })).toEqual({ allowed: true });
    }
  });

  it('denies an eligible role WHOSE assigned profile lacks alerts.send', () => {
    const decision = canSendAlert({ role: 'agent', capabilities: ['tickets.manage'] });
    expect(decision).toEqual({
      allowed: false,
      reason: 'CAPABILITY',
      message: 'Your permission profile does not grant alerts.send; cannot send alerts.',
    });
  });

  it('denies an eligible role with an assigned profile granting nothing (empty array)', () => {
    expect(canSendAlert({ role: 'owner', capabilities: [] })).toEqual({
      allowed: false,
      reason: 'CAPABILITY',
      message: 'Your permission profile does not grant alerts.send; cannot send alerts.',
    });
  });

  it('allows an eligible role WHOSE assigned profile explicitly grants alerts.send', () => {
    expect(canSendAlert({ role: 'agent', capabilities: ['alerts.send'] })).toEqual({
      allowed: true,
    });
  });
});
