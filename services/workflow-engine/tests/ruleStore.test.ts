import { describe, expect, it } from 'vitest';
import {
  RuleStore,
  formatThen,
  formatWhen,
  workflowCatalog,
} from '../src/ruleStore.js';

describe('ruleStore ADR-NX-031', () => {
  it('seeds legacy rules per tenant and isolates tenants', () => {
    const store = new RuleStore();
    const a = store.list('ten-a');
    const b = store.list('ten-b');
    expect(a.some((r) => r.id === 'escalate_open_ticket')).toBe(true);
    expect(b.some((r) => r.id === 'billing_overdue_nudge')).toBe(true);
    store.delete('ten-a', 'escalate_open_ticket');
    expect(store.get('ten-a', 'escalate_open_ticket')).toBeNull();
    expect(store.get('ten-b', 'escalate_open_ticket')).not.toBeNull();
  });

  it('creates structured rule with derived when/then', () => {
    const store = new RuleStore();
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
  });

  it('catalog expose allowlists', () => {
    const c = workflowCatalog();
    expect(c.fields).toContain('ticket.status');
    expect(c.ops).toContain('gte');
    expect(c.actions).toContain('notify_ops');
  });
});
