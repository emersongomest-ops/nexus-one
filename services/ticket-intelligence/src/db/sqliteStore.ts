import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { ulid } from 'ulid';
import type { TicketRow, TicketStatus } from './types.js';
import type { TicketStore } from './ticketStore.js';

const DDL = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  sla_due_at TEXT,
  sla_breached_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_tenant_status_idx ON tickets (tenant_id, status);
`;

export function openSqliteStore(databasePath: string): TicketStore {
  if (databasePath !== ':memory:') {
    const dir = path.dirname(path.resolve(databasePath));
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.exec(DDL);

  return {
    async create(input) {
      const now = new Date().toISOString();
      const row: TicketRow = {
        id: ulid(),
        tenant_id: input.tenantId,
        created_by: input.userId,
        subject: input.subject,
        status: 'open',
        sla_due_at: input.slaDueAt,
        sla_breached_at: null,
        created_at: now,
        updated_at: now,
      };
      db.prepare(
        `INSERT INTO tickets
          (id, tenant_id, created_by, subject, status, sla_due_at, sla_breached_at, created_at, updated_at)
         VALUES
          (@id, @tenant_id, @created_by, @subject, @status, @sla_due_at, @sla_breached_at, @created_at, @updated_at)`,
      ).run(row);
      return row;
    },
    async listByTenant(tenantId, limit = 100) {
      return db
        .prepare(
          `SELECT * FROM tickets WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
        )
        .all(tenantId, limit) as TicketRow[];
    },
    async findForTenant(tenantId, ticketId) {
      const row = db
        .prepare(`SELECT * FROM tickets WHERE tenant_id = ? AND id = ?`)
        .get(tenantId, ticketId) as TicketRow | undefined;
      return row ?? null;
    },
    async updateStatus(ticketId, status: TicketStatus, slaBreachedAt) {
      const updatedAt = new Date().toISOString();
      db.prepare(
        `UPDATE tickets SET status = ?, sla_breached_at = ?, updated_at = ? WHERE id = ?`,
      ).run(status, slaBreachedAt, updatedAt, ticketId);
      return db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId) as TicketRow;
    },
    async close() {
      db.close();
    },
  };
}
