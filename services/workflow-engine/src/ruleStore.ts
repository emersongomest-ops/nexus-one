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
  else_actions: WfAction[];
  /** Derived display strings */
  when: string;
  then: string;
  else: string;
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

/** Same shape as then_actions — used for else branch display. */
export const formatElse = formatThen;

/** Resolves dotted field paths (e.g. ticket.status) from execution input. */
export function resolveInputField(
  input: Record<string, unknown>,
  field: WfField,
): string | undefined {
  const parts = field.split('.');
  let cur: unknown = input;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  if (cur === undefined || cur === null) return undefined;
  return String(cur);
}

function compareValues(left: string, op: WfOp, right: string): boolean {
  const numLeft = Number(left);
  const numRight = Number(right);
  const numeric =
    left.trim() !== '' &&
    right.trim() !== '' &&
    !Number.isNaN(numLeft) &&
    !Number.isNaN(numRight);

  if (numeric) {
    switch (op) {
      case 'eq':
        return numLeft === numRight;
      case 'neq':
        return numLeft !== numRight;
      case 'gt':
        return numLeft > numRight;
      case 'gte':
        return numLeft >= numRight;
      case 'lt':
        return numLeft < numRight;
      case 'lte':
        return numLeft <= numRight;
      default:
        return false;
    }
  }

  switch (op) {
    case 'eq':
      return left === right;
    case 'neq':
      return left !== right;
    case 'gt':
      return left > right;
    case 'gte':
      return left >= right;
    case 'lt':
      return left < right;
    case 'lte':
      return left <= right;
    default:
      return false;
  }
}

/** True when every condition in when_all matches the input (AND semantics). */
export function evaluateWhenAll(
  conditions: WfCondition[],
  input: Record<string, unknown>,
): boolean {
  if (!conditions.length) return true;
  return conditions.every((c) => {
    const actual = resolveInputField(input, c.field);
    if (actual === undefined) return false;
    return compareValues(actual, c.op, c.value);
  });
}

export type WfResolvedBranch = {
  branch: 'then' | 'else';
  matched: boolean;
  actions: WfAction[];
};

/** Picks then_actions when when_all matches; otherwise else_actions (may be empty). */
export function resolveRuleActions(
  rule: Pick<WfRuleRecord, 'when_all' | 'then_actions' | 'else_actions'>,
  input: Record<string, unknown>,
): WfResolvedBranch {
  const matched = evaluateWhenAll(rule.when_all, input);
  if (matched) {
    return { branch: 'then', matched: true, actions: rule.then_actions };
  }
  return {
    branch: 'else',
    matched: false,
    actions: rule.else_actions ?? [],
  };
}

const SEED_TEMPLATES: Array<{
  id: string;
  name: string;
  when_all: WfCondition[];
  then_actions: WfAction[];
  else_actions: WfAction[];
}> = [
  {
    id: 'escalate_open_ticket',
    name: 'Escalate open ticket',
    when_all: [
      { field: 'ticket.status', op: 'eq', value: 'open' },
      { field: 'ticket.age_hours', op: 'gt', value: '24' },
    ],
    then_actions: [{ type: 'notify_ops' }, { type: 'raise_priority' }],
    else_actions: [{ type: 'audit' }],
  },
  {
    id: 'billing_overdue_nudge',
    name: 'Billing overdue nudge',
    when_all: [{ field: 'invoice.status', op: 'eq', value: 'overdue' }],
    then_actions: [
      { type: 'enqueue_notification', channel: 'email' },
      { type: 'audit' },
    ],
    else_actions: [{ type: 'notify_ops' }],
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
  else_actions_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS wf_rules_tenant_idx ON wf_rules (tenant_id);

-- Quality review finding: executions used to live in a plain in-memory Map — a restart
-- (deploy, crash, scale event) silently erased the entire automation run history. Same
-- SQLite file/connection as wf_rules; no new service or infra needed.
CREATE TABLE IF NOT EXISTS wf_executions (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  status TEXT NOT NULL,
  input_json TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wf_executions_tenant_idx ON wf_executions (tenant_id, created_at DESC);
`;

type DbRow = {
  tenant_id: string;
  id: string;
  name: string;
  enabled: number;
  when_all_json: string;
  then_actions_json: string;
  else_actions_json?: string;
  created_at: string;
  updated_at: string;
};

function rowToRecord(row: DbRow): WfRuleRecord {
  const when_all = JSON.parse(row.when_all_json) as WfCondition[];
  const then_actions = JSON.parse(row.then_actions_json) as WfAction[];
  const else_actions = JSON.parse(row.else_actions_json ?? '[]') as WfAction[];
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    name: row.name,
    enabled: row.enabled === 1,
    when_all,
    then_actions,
    else_actions,
    when: formatWhen(when_all),
    then: formatThen(then_actions),
    else: formatElse(else_actions),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export type WfExecutionRecord = {
  id: string;
  rule_id: string;
  tenant_id: string;
  status: 'completed' | 'rejected';
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

type ExecutionDbRow = {
  id: string;
  tenant_id: string;
  rule_id: string;
  status: string;
  input_json: string;
  result_json: string;
  created_at: string;
};

function rowToExecution(row: ExecutionDbRow): WfExecutionRecord {
  return {
    id: row.id,
    rule_id: row.rule_id,
    tenant_id: row.tenant_id,
    status: row.status as WfExecutionRecord['status'],
    input: JSON.parse(row.input_json) as Record<string, unknown>,
    result: JSON.parse(row.result_json) as Record<string, unknown>,
    created_at: row.created_at,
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
    this.ensureElseActionsColumn();
  }

  /** Idempotent migration for stores created before else_actions existed. */
  private ensureElseActionsColumn(): void {
    const cols = this.db
      .prepare(`PRAGMA table_info(wf_rules)`)
      .all() as Array<{ name: string }>;
    if (cols.some((c) => c.name === 'else_actions_json')) return;
    this.db.exec(
      `ALTER TABLE wf_rules ADD COLUMN else_actions_json TEXT NOT NULL DEFAULT '[]'`,
    );
  }

  private ensureSeed(tenantId: string): void {
    const count = this.db
      .prepare(`SELECT COUNT(*) AS c FROM wf_rules WHERE tenant_id = ?`)
      .get(tenantId) as { c: number };
    const now = new Date().toISOString();
    if (count.c === 0) {
      const insert = this.db.prepare(
        `INSERT INTO wf_rules
          (tenant_id, id, name, enabled, when_all_json, then_actions_json, else_actions_json, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)`,
      );
      const tx = this.db.transaction(() => {
        for (const seed of SEED_TEMPLATES) {
          insert.run(
            tenantId,
            seed.id,
            seed.name,
            JSON.stringify(seed.when_all),
            JSON.stringify(seed.then_actions),
            JSON.stringify(seed.else_actions),
            now,
            now,
          );
        }
      });
      tx();
      return;
    }
    // Lab refresh: backfill else_actions on known seeds that still have [].
    const patch = this.db.prepare(
      `UPDATE wf_rules
          SET else_actions_json = ?, when_all_json = ?, then_actions_json = ?, updated_at = ?
        WHERE tenant_id = ? AND id = ?
          AND (else_actions_json = '[]' OR else_actions_json IS NULL)`,
    );
    const refresh = this.db.transaction(() => {
      for (const seed of SEED_TEMPLATES) {
        if (seed.else_actions.length === 0) continue;
        patch.run(
          JSON.stringify(seed.else_actions),
          JSON.stringify(seed.when_all),
          JSON.stringify(seed.then_actions),
          now,
          tenantId,
          seed.id,
        );
      }
    });
    refresh();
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
      else_actions?: WfAction[];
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
    const else_actions = input.else_actions ?? [];
    this.db
      .prepare(
        `INSERT INTO wf_rules
          (tenant_id, id, name, enabled, when_all_json, then_actions_json, else_actions_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        tenantId,
        id,
        input.name.trim(),
        enabled ? 1 : 0,
        JSON.stringify(input.when_all),
        JSON.stringify(input.then_actions),
        JSON.stringify(else_actions),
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
      else_actions: WfAction[];
    }>,
  ): WfRuleRecord | null {
    const cur = this.get(tenantId, id);
    if (!cur) return null;
    const when_all = patch.when_all ?? cur.when_all;
    const then_actions = patch.then_actions ?? cur.then_actions;
    const else_actions = patch.else_actions ?? cur.else_actions;
    const name = patch.name?.trim() || cur.name;
    const enabled = patch.enabled ?? cur.enabled;
    const updated_at = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE wf_rules
         SET name = ?, enabled = ?, when_all_json = ?, then_actions_json = ?, else_actions_json = ?, updated_at = ?
         WHERE tenant_id = ? AND id = ?`,
      )
      .run(
        name,
        enabled ? 1 : 0,
        JSON.stringify(when_all),
        JSON.stringify(then_actions),
        JSON.stringify(else_actions),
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

  /** O(1) insert — id is caller-supplied (randomUUID from routes.ts). */
  recordExecution(input: {
    id: string;
    tenantId: string;
    ruleId: string;
    status: WfExecutionRecord['status'];
    input: Record<string, unknown>;
    result: Record<string, unknown>;
  }): WfExecutionRecord {
    const row: ExecutionDbRow = {
      id: input.id,
      tenant_id: input.tenantId,
      rule_id: input.ruleId,
      status: input.status,
      input_json: JSON.stringify(input.input),
      result_json: JSON.stringify(input.result),
      created_at: new Date().toISOString(),
    };
    this.db
      .prepare(
        `INSERT INTO wf_executions (id, tenant_id, rule_id, status, input_json, result_json, created_at)
         VALUES (@id, @tenant_id, @rule_id, @status, @input_json, @result_json, @created_at)`,
      )
      .run(row);
    return rowToExecution(row);
  }

  /** O(limit) with the tenant+created_at index — capped, never a full table scan. */
  listExecutions(tenantId: string, limit = 50): WfExecutionRecord[] {
    const capped = Math.max(1, Math.min(200, limit));
    const rows = this.db
      .prepare(
        `SELECT * FROM wf_executions WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
      )
      .all(tenantId, capped) as ExecutionDbRow[];
    return rows.map(rowToExecution);
  }

  getExecution(tenantId: string, id: string): WfExecutionRecord | null {
    const row = this.db
      .prepare(`SELECT * FROM wf_executions WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, id) as ExecutionDbRow | undefined;
    return row ? rowToExecution(row) : null;
  }

  clearForTests(): void {
    this.db.exec(`DELETE FROM wf_rules`);
    this.db.exec(`DELETE FROM wf_executions`);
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
