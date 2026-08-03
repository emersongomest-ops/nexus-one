import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type OutboxRow = {
  id: string;
  channel: string;
  template: string;
  correlation_id: string;
  idempotency_key: string | null;
  status: 'pending' | 'published' | 'failed';
  created_at: number;
  published_at: number | null;
  error: string | null;
  /** ADR-NX-041 */
  recipient: string | null;
  subject: string | null;
  body: string | null;
};

export type DeliveredRow = {
  id: string;
  outbox_id: string;
  channel: string;
  template: string;
  correlation_id: string;
  delivered_at: number;
};

export class OutboxStore {
  readonly db: Database.Database;

  constructor(databasePath: string) {
    mkdirSync(dirname(databasePath), { recursive: true });
    this.db = new Database(databasePath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL,
        template TEXT NOT NULL,
        correlation_id TEXT NOT NULL,
        idempotency_key TEXT,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        published_at INTEGER,
        error TEXT,
        recipient TEXT,
        subject TEXT,
        body TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_idem
        ON outbox(idempotency_key) WHERE idempotency_key IS NOT NULL;
      CREATE TABLE IF NOT EXISTS delivered (
        id TEXT PRIMARY KEY,
        outbox_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        template TEXT NOT NULL,
        correlation_id TEXT NOT NULL,
        delivered_at INTEGER NOT NULL
      );
    `);
    this.ensureEmailColumns();
  }

  /** ADR-NX-041 — additive columns for existing lab DBs. */
  private ensureEmailColumns(): void {
    const cols = this.db.prepare(`PRAGMA table_info(outbox)`).all() as Array<{ name: string }>;
    const names = new Set(cols.map((c) => c.name));
    if (!names.has('recipient')) {
      this.db.exec(`ALTER TABLE outbox ADD COLUMN recipient TEXT`);
    }
    if (!names.has('subject')) {
      this.db.exec(`ALTER TABLE outbox ADD COLUMN subject TEXT`);
    }
    if (!names.has('body')) {
      this.db.exec(`ALTER TABLE outbox ADD COLUMN body TEXT`);
    }
  }

  close(): void {
    this.db.close();
  }

  findByIdempotency(key: string): OutboxRow | undefined {
    return this.db
      .prepare('SELECT * FROM outbox WHERE idempotency_key = ?')
      .get(key) as OutboxRow | undefined;
  }

  insertPending(input: {
    channel: string;
    template: string;
    correlationId: string;
    idempotencyKey: string | null;
    recipient?: string | null;
    subject?: string | null;
    body?: string | null;
  }): OutboxRow {
    if (input.idempotencyKey) {
      const existing = this.findByIdempotency(input.idempotencyKey);
      if (existing) return existing;
    }
    const row: OutboxRow = {
      id: randomUUID(),
      channel: input.channel,
      template: input.template,
      correlation_id: input.correlationId,
      idempotency_key: input.idempotencyKey,
      status: 'pending',
      created_at: Date.now(),
      published_at: null,
      error: null,
      recipient: input.recipient ?? null,
      subject: input.subject ?? null,
      body: input.body ?? null,
    };
    this.db
      .prepare(
        `INSERT INTO outbox
        (id, channel, template, correlation_id, idempotency_key, status, created_at, published_at, error, recipient, subject, body)
        VALUES (@id, @channel, @template, @correlation_id, @idempotency_key, @status, @created_at, @published_at, @error, @recipient, @subject, @body)`,
      )
      .run(row);
    return row;
  }

  listPending(limit = 50): OutboxRow[] {
    return this.db
      .prepare(
        `SELECT * FROM outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?`,
      )
      .all(limit) as OutboxRow[];
  }

  listRecent(limit = 50): OutboxRow[] {
    return this.db
      .prepare(`SELECT * FROM outbox ORDER BY created_at DESC LIMIT ?`)
      .all(limit) as OutboxRow[];
  }

  markPublished(id: string): void {
    this.db
      .prepare(
        `UPDATE outbox SET status = 'published', published_at = ?, error = NULL WHERE id = ?`,
      )
      .run(Date.now(), id);
  }

  markFailed(id: string, error: string): void {
    this.db
      .prepare(`UPDATE outbox SET status = 'failed', error = ? WHERE id = ?`)
      .run(error.slice(0, 500), id);
  }

  recordDelivered(msg: {
    outboxId: string;
    channel: string;
    template: string;
    correlationId: string;
  }): DeliveredRow {
    const row: DeliveredRow = {
      id: randomUUID(),
      outbox_id: msg.outboxId,
      channel: msg.channel,
      template: msg.template,
      correlation_id: msg.correlationId,
      delivered_at: Date.now(),
    };
    this.db
      .prepare(
        `INSERT INTO delivered (id, outbox_id, channel, template, correlation_id, delivered_at)
         VALUES (@id, @outbox_id, @channel, @template, @correlation_id, @delivered_at)`,
      )
      .run(row);
    return row;
  }

  findDeliveredByOutboxId(outboxId: string): DeliveredRow | undefined {
    return this.db
      .prepare('SELECT * FROM delivered WHERE outbox_id = ? ORDER BY delivered_at DESC LIMIT 1')
      .get(outboxId) as DeliveredRow | undefined;
  }

  listRecentDelivered(limit = 50): DeliveredRow[] {
    const capped = Math.max(1, Math.min(100, limit));
    return this.db
      .prepare(
        `SELECT * FROM delivered ORDER BY delivered_at DESC LIMIT ?`,
      )
      .all(capped) as DeliveredRow[];
  }

  countByStatus(): Record<string, number> {
    const rows = this.db
      .prepare(`SELECT status, COUNT(*) AS c FROM outbox GROUP BY status`)
      .all() as Array<{ status: string; c: number }>;
    const out: Record<string, number> = { pending: 0, published: 0, failed: 0 };
    for (const r of rows) out[r.status] = r.c;
    return out;
  }
}
