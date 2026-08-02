/**
 * No-code workflow rule catalog + SQLite store (ADR-NX-031 / ADR-NX-034).
 * Allowlists reject unknown fields/ops/actions (deny by default).
 */

import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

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

const DDL = `
CREATE TABLE IF NOT EXISTS wf_rules (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  when_all_json TEXT NOT NULL,
  then_actions_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS wf_rules_tenant_idx ON wf_rules (tenant_id);
`;

type DbRow = {
  tenant_id: string;
  id: string;
  name: string;
  enabled: number;
  when_all_json: string;
  then_actions_json: string;
  created_at: string;
  updated_at: string;
};

function rowToRecord(row: DbRow): WfRuleRecord {
  const when_all = JSON.parse(row.when_all_json) as WfCondition[];
  const then_actions = JSON.parse(row.then_actions_json) as WfAction[];
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    name: row.name,
    enabled: row.enabled === 1,
    when_all,
    then_actions,
    when: formatWhen(when_all),
    then: formatThen(then_actions),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class RuleStore {
  private readonly db: Database.Database;

  constructor(databasePath = ':memory:') {
    if (databasePath !== ':memory:') {
      const dir = path.dirname(path.resolve(databasePath));
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new Database(databasePath);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(DDL);
  }

  private ensureSeed(tenantId: string): void {
    const count = this.db
      .prepare(`SELECT COUNT(*) AS c FROM wf_rules WHERE tenant_id = ?`)
      .get(tenantId) as { c: number };
    if (count.c > 0) return;
    const now = new Date().toISOString();
    const insert = this.db.prepare(
      `INSERT INTO wf_rules
        (tenant_id, id, name, enabled, when_all_json, then_actions_json, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?)`,
    );
    const tx = this.db.transaction(() => {
      for (const seed of SEED_TEMPLATES) {
        insert.run(
          tenantId,
          seed.id,
          seed.name,
          JSON.stringify(seed.when_all),
          JSON.stringify(seed.then_actions),
          now,
          now,
        );
      }
    });
    tx();
  }

  list(tenantId: string): WfRuleRecord[] {
    this.ensureSeed(tenantId);
    const rows = this.db
      .prepare(
        `SELECT * FROM wf_rules WHERE tenant_id = ? ORDER BY id ASC`,
      )
      .all(tenantId) as DbRow[];
    return rows.map(rowToRecord);
  }

  get(tenantId: string, id: string): WfRuleRecord | null {
    this.ensureSeed(tenantId);
    const row = this.db
      .prepare(`SELECT * FROM wf_rules WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, id) as DbRow | undefined;
    return row ? rowToRecord(row) : null;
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
    this.ensureSeed(tenantId);
    const id =
      input.id?.trim() ||
      `wf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const existing = this.db
      .prepare(`SELECT 1 AS x FROM wf_rules WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, id);
    if (existing) {
      throw Object.assign(new Error('Rule id already exists.'), {
        code: 'RULE_EXISTS',
        statusCode: 409,
      });
    }
    const now = new Date().toISOString();
    const enabled = input.enabled !== false;
    this.db
      .prepare(
        `INSERT INTO wf_rules
          (tenant_id, id, name, enabled, when_all_json, then_actions_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        tenantId,
        id,
        input.name.trim(),
        enabled ? 1 : 0,
        JSON.stringify(input.when_all),
        JSON.stringify(input.then_actions),
        now,
        now,
      );
    return this.get(tenantId, id)!;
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
    const cur = this.get(tenantId, id);
    if (!cur) return null;
    const when_all = patch.when_all ?? cur.when_all;
    const then_actions = patch.then_actions ?? cur.then_actions;
    const name = patch.name?.trim() || cur.name;
    const enabled = patch.enabled ?? cur.enabled;
    const updated_at = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE wf_rules
         SET name = ?, enabled = ?, when_all_json = ?, then_actions_json = ?, updated_at = ?
         WHERE tenant_id = ? AND id = ?`,
      )
      .run(
        name,
        enabled ? 1 : 0,
        JSON.stringify(when_all),
        JSON.stringify(then_actions),
        updated_at,
        tenantId,
        id,
      );
    return this.get(tenantId, id);
  }

  delete(tenantId: string, id: string): boolean {
    this.ensureSeed(tenantId);
    const result = this.db
      .prepare(`DELETE FROM wf_rules WHERE tenant_id = ? AND id = ?`)
      .run(tenantId, id);
    return Number(result.changes ?? 0) > 0;
  }

  clearForTests(): void {
    this.db.exec(`DELETE FROM wf_rules`);
  }

  close(): void {
    this.db.close();
  }
}

export function openRuleStore(databasePath: string): RuleStore {
  return new RuleStore(databasePath);
}

export function workflowCatalog() {
  return {
    fields: [...WF_FIELDS],
    ops: [...WF_OPS],
    actions: [...WF_ACTIONS],
    channels: [...WF_CHANNELS],
  };
}
