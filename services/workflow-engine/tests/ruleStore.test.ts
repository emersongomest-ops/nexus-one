import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RuleStore,
  formatThen,
  formatWhen,
  openRuleStore,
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
    expect(formatWhen(row.when_all)).toBe(row.when);
    expect(formatThen(row.then_actions)).toBe(row.then);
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
