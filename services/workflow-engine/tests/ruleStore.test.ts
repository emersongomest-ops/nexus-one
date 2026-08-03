import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RuleStore,
  evaluateWhenAll,
  formatElse,
  formatThen,
  formatWhen,
  openRuleStore,
  resolveRuleActions,
  workflowCatalog,
} from '../src/ruleStore.js';

describe('ruleStore ADR-NX-031/034', () => {
  it('seeds legacy rules per tenant and isolates tenants', () => {
    const store = new RuleStore(':memory:');
    const a = store.list('ten-a');
    const b = store.list('ten-b');
    expect(a.some((r) => r.id === 'escalate_open_ticket')).toBe(true);
    expect(b.some((r) => r.id === 'billing_overdue_nudge')).toBe(true);
    store.delete('ten-a', 'escalate_open_ticket');
    expect(store.get('ten-a', 'escalate_open_ticket')).toBeNull();
    expect(store.get('ten-b', 'escalate_open_ticket')).not.toBeNull();
    store.close();
  });

  it('seeds escalate with multi when/then/else nodes', () => {
    const store = new RuleStore(':memory:');
    const escalate = store.get('ten-multi', 'escalate_open_ticket');
    expect(escalate).not.toBeNull();
    expect(escalate!.when_all.length).toBeGreaterThanOrEqual(2);
    expect(escalate!.then_actions.length).toBeGreaterThanOrEqual(2);
    expect(escalate!.else_actions.length).toBeGreaterThanOrEqual(1);
    store.close();
  });

  it('backfills empty else_actions on known seeds', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wf-seed-'));
    const dbPath = join(dir, 'wf.sqlite');
    const store = openRuleStore(dbPath);
    const escalate = store.get('ten-bf', 'escalate_open_ticket')!;
    store.update('ten-bf', escalate.id, { else_actions: [] });
    store.close();

    const reopened = openRuleStore(dbPath);
    const refreshed = reopened.get('ten-bf', 'escalate_open_ticket')!;
    expect(refreshed.else_actions.length).toBeGreaterThanOrEqual(1);
    reopened.close();
  });

  it('creates structured rule with derived when/then', () => {
    const store = new RuleStore(':memory:');
    const row = store.create('ten-x', {
      name: 'Premium critical',
      when_all: [
        { field: 'customer.tier', op: 'eq', value: 'premium' },
        { field: 'ticket.status', op: 'eq', value: 'open' },
      ],
      then_actions: [
        { type: 'escalate_supervisor' },
        { type: 'enqueue_notification', channel: 'email' },
      ],
    });
    expect(row.when).toContain('customer.tier eq premium');
    expect(row.then).toContain('enqueue_notification(email)');
    expect(row.else).toBe('(noop)');
    expect(row.else_actions).toEqual([]);
    expect(formatWhen(row.when_all)).toBe(row.when);
    expect(formatThen(row.then_actions)).toBe(row.then);
    expect(formatElse(row.else_actions)).toBe(row.else);
    store.close();
  });

  it('persists else_actions and evaluates else branch', () => {
    const store = new RuleStore(':memory:');
    const row = store.create('ten-else', {
      name: 'Status fallback',
      when_all: [{ field: 'ticket.status', op: 'eq', value: 'open' }],
      then_actions: [{ type: 'notify_ops' }],
      else_actions: [{ type: 'audit' }],
    });
    expect(row.else_actions).toHaveLength(1);
    expect(row.else).toContain('audit');

    const matched = resolveRuleActions(row, {
      ticket: { status: 'open' },
    });
    expect(matched.branch).toBe('then');
    expect(matched.actions[0]?.type).toBe('notify_ops');

    const fallback = resolveRuleActions(row, {
      ticket: { status: 'closed' },
    });
    expect(fallback.branch).toBe('else');
    expect(fallback.matched).toBe(false);
    expect(fallback.actions[0]?.type).toBe('audit');
    expect(
      evaluateWhenAll(row.when_all, { ticket: { status: 'open' } }),
    ).toBe(true);
    expect(
      evaluateWhenAll(row.when_all, { ticket: { status: 'closed' } }),
    ).toBe(false);
    store.close();
  });

  it('persists rules across store reopen (ADR-NX-034)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wf-sqlite-'));
    const dbPath = join(dir, 'rules.sqlite');
    const first = openRuleStore(dbPath);
    first.create('ten-persist', {
      id: 'custom_persist',
      name: 'Persisted',
      when_all: [{ field: 'ticket.status', op: 'eq', value: 'open' }],
      then_actions: [{ type: 'audit' }],
      else_actions: [],
    });
    first.close();

    const second = openRuleStore(dbPath);
    const row = second.get('ten-persist', 'custom_persist');
    expect(row?.name).toBe('Persisted');
    expect(row?.then_actions[0]?.type).toBe('audit');
    second.close();
  });

  it('catalog expose allowlists', () => {
    const c = workflowCatalog();
    expect(c.fields).toContain('ticket.status');
    expect(c.ops).toContain('gte');
    expect(c.actions).toContain('notify_ops');
  });
});
