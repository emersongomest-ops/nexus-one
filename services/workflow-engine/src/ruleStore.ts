/**
 * No-code workflow rule catalog + store (ADR-NX-031).
 * Allowlists reject unknown fields/ops/actions (deny by default).
 */

export const WF_FIELDS = [
  'ticket.status',
  'ticket.age_hours',
  'invoice.status',
  'customer.tier',
] as const;

export const WF_OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'] as const;

export const WF_ACTIONS = [
  'notify_ops',
  'raise_priority',
  'enqueue_notification',
  'audit',
  'escalate_supervisor',
] as const;

export const WF_CHANNELS = ['email', 'push', 'sms'] as const;

export type WfField = (typeof WF_FIELDS)[number];
export type WfOp = (typeof WF_OPS)[number];
export type WfActionType = (typeof WF_ACTIONS)[number];
export type WfChannel = (typeof WF_CHANNELS)[number];

export type WfCondition = {
  field: WfField;
  op: WfOp;
  value: string;
};

export type WfAction = {
  type: WfActionType;
  channel?: WfChannel;
};

export type WfRuleRecord = {
  id: string;
  tenant_id: string;
  name: string;
  enabled: boolean;
  when_all: WfCondition[];
  then_actions: WfAction[];
  /** Derived display strings */
  when: string;
  then: string;
  created_at: string;
  updated_at: string;
};

export function formatWhen(conditions: WfCondition[]): string {
  if (!conditions.length) return '(always)';
  return conditions
    .map((c) => `${c.field} ${c.op} ${c.value}`)
    .join(' AND ');
}

export function formatThen(actions: WfAction[]): string {
  if (!actions.length) return '(noop)';
  return actions
    .map((a) => (a.channel ? `${a.type}(${a.channel})` : a.type))
    .join(' + ');
}

const SEED_TEMPLATES: Array<{
  id: string;
  name: string;
  when_all: WfCondition[];
  then_actions: WfAction[];
}> = [
  {
    id: 'escalate_open_ticket',
    name: 'Escalate open ticket',
    when_all: [
      { field: 'ticket.status', op: 'eq', value: 'open' },
      { field: 'ticket.age_hours', op: 'gt', value: '24' },
    ],
    then_actions: [{ type: 'notify_ops' }, { type: 'raise_priority' }],
  },
  {
    id: 'billing_overdue_nudge',
    name: 'Billing overdue nudge',
    when_all: [{ field: 'invoice.status', op: 'eq', value: 'overdue' }],
    then_actions: [
      { type: 'enqueue_notification', channel: 'email' },
      { type: 'audit' },
    ],
  },
];

export class RuleStore {
  private readonly byTenant = new Map<string, Map<string, WfRuleRecord>>();

  private bucket(tenantId: string): Map<string, WfRuleRecord> {
    let map = this.byTenant.get(tenantId);
    if (!map) {
      map = new Map();
      this.byTenant.set(tenantId, map);
      const now = new Date().toISOString();
      for (const seed of SEED_TEMPLATES) {
        map.set(seed.id, {
          id: seed.id,
          tenant_id: tenantId,
          name: seed.name,
          enabled: true,
          when_all: seed.when_all,
          then_actions: seed.then_actions,
          when: formatWhen(seed.when_all),
          then: formatThen(seed.then_actions),
          created_at: now,
          updated_at: now,
        });
      }
    }
    return map;
  }

  list(tenantId: string): WfRuleRecord[] {
    return [...this.bucket(tenantId).values()].sort((a, b) =>
      a.id.localeCompare(b.id),
    );
  }

  get(tenantId: string, id: string): WfRuleRecord | null {
    return this.bucket(tenantId).get(id) ?? null;
  }

  create(
    tenantId: string,
    input: {
      id?: string;
      name: string;
      enabled?: boolean;
      when_all: WfCondition[];
      then_actions: WfAction[];
    },
  ): WfRuleRecord {
    const map = this.bucket(tenantId);
    const id =
      input.id?.trim() ||
      `wf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    if (map.has(id)) {
      throw Object.assign(new Error('Rule id already exists.'), {
        code: 'RULE_EXISTS',
        statusCode: 409,
      });
    }
    const now = new Date().toISOString();
    const row: WfRuleRecord = {
      id,
      tenant_id: tenantId,
      name: input.name.trim(),
      enabled: input.enabled !== false,
      when_all: input.when_all,
      then_actions: input.then_actions,
      when: formatWhen(input.when_all),
      then: formatThen(input.then_actions),
      created_at: now,
      updated_at: now,
    };
    map.set(id, row);
    return row;
  }

  update(
    tenantId: string,
    id: string,
    patch: Partial<{
      name: string;
      enabled: boolean;
      when_all: WfCondition[];
      then_actions: WfAction[];
    }>,
  ): WfRuleRecord | null {
    const map = this.bucket(tenantId);
    const cur = map.get(id);
    if (!cur) return null;
    const when_all = patch.when_all ?? cur.when_all;
    const then_actions = patch.then_actions ?? cur.then_actions;
    const next: WfRuleRecord = {
      ...cur,
      name: patch.name?.trim() || cur.name,
      enabled: patch.enabled ?? cur.enabled,
      when_all,
      then_actions,
      when: formatWhen(when_all),
      then: formatThen(then_actions),
      updated_at: new Date().toISOString(),
    };
    map.set(id, next);
    return next;
  }

  delete(tenantId: string, id: string): boolean {
    return this.bucket(tenantId).delete(id);
  }

  clearForTests(): void {
    this.byTenant.clear();
  }
}

export const ruleStore = new RuleStore();

export function workflowCatalog() {
  return {
    fields: [...WF_FIELDS],
    ops: [...WF_OPS],
    actions: [...WF_ACTIONS],
    channels: [...WF_CHANNELS],
  };
}
