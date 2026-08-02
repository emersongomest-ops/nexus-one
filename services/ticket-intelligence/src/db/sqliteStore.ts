import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { ulid } from 'ulid';
import type {
  TicketMessage,
  TicketPriority,
  TicketRow,
  TicketStatus,
  TicketTheme,
} from './types.js';
import type { TicketStore } from './ticketStore.js';

const DDL = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'open',
  priority TEXT NOT NULL DEFAULT 'normal',
  assignee_user_id INTEGER,
  sla_due_at TEXT,
  sla_breached_at TEXT,
  first_response_at TEXT,
  team TEXT,
  area TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_tenant_status_idx ON tickets (tenant_id, status);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  author_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ticket_messages_ticket_idx ON ticket_messages (tenant_id, ticket_id, created_at);
`;

function migrateColumns(db: Database.Database): void {
  const cols = db.prepare(`PRAGMA table_info(tickets)`).all() as Array<{ name: string }>;
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('description')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN description TEXT NOT NULL DEFAULT ''`);
  }
  if (!names.has('theme')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN theme TEXT NOT NULL DEFAULT 'general'`);
  }
  if (!names.has('priority')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal'`);
  }
  if (!names.has('assignee_user_id')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN assignee_user_id INTEGER`);
  }
  if (!names.has('first_response_at')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN first_response_at TEXT`);
  }
  if (!names.has('team')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN team TEXT`);
  }
  if (!names.has('area')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN area TEXT`);
  }
}

export function openSqliteStore(databasePath: string): TicketStore {
  if (databasePath !== ':memory:') {
    const dir = path.dirname(path.resolve(databasePath));
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.exec(DDL);
  migrateColumns(db);

  return {
    async create(input) {
      const now = new Date().toISOString();
      const row: TicketRow = {
        id: ulid(),
        tenant_id: input.tenantId,
        created_by: input.userId,
        subject: input.subject,
        description: input.description,
        theme: input.theme,
        status: 'open',
        priority: input.priority,
        assignee_user_id: input.assigneeUserId,
        team: input.team,
        area: input.area,
        sla_due_at: input.slaDueAt,
        sla_breached_at: null,
        first_response_at: null,
        created_at: now,
        updated_at: now,
      };
      db.prepare(
        `INSERT INTO tickets
          (id, tenant_id, created_by, subject, description, theme, status, priority, assignee_user_id,
           team, area, sla_due_at, sla_breached_at, first_response_at, created_at, updated_at)
         VALUES
          (@id, @tenant_id, @created_by, @subject, @description, @theme, @status, @priority, @assignee_user_id,
           @team, @area, @sla_due_at, @sla_breached_at, @first_response_at, @created_at, @updated_at)`,
      ).run(row);
      return row;
    },
    /** O(k) com índice (tenant_id, status/created) — LIMIT k, sem N+1. */
    async listByTenant(tenantId, limit = 100) {
      return (db
        .prepare(
          `SELECT * FROM tickets WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
        )
        .all(tenantId, limit) as TicketRow[]).map(normalizeTicket);
    },
    async findForTenant(tenantId, ticketId) {
      const row = db
        .prepare(`SELECT * FROM tickets WHERE tenant_id = ? AND id = ?`)
        .get(tenantId, ticketId) as TicketRow | undefined;
      return row ? normalizeTicket(row) : null;
    },
    async updateStatus(ticketId, status: TicketStatus, slaBreachedAt) {
      return this.updateFields(ticketId, { status, slaBreachedAt });
    },
    async updateFields(ticketId, fields) {
      const current = normalizeTicket(
        db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId) as TicketRow,
      );
      const updatedAt = new Date().toISOString();
      const next: TicketRow = {
        ...current,
        status: fields.status ?? current.status,
        sla_breached_at:
          fields.slaBreachedAt !== undefined
            ? fields.slaBreachedAt
            : current.sla_breached_at,
        first_response_at:
          fields.firstResponseAt !== undefined
            ? fields.firstResponseAt
            : current.first_response_at,
        sla_due_at:
          fields.slaDueAt !== undefined ? fields.slaDueAt : current.sla_due_at,
        priority: fields.priority ?? current.priority,
        assignee_user_id:
          fields.assigneeUserId !== undefined
            ? fields.assigneeUserId
            : current.assignee_user_id,
        team: fields.team !== undefined ? fields.team : current.team,
        area: fields.area !== undefined ? fields.area : current.area,
        updated_at: updatedAt,
      };
      db.prepare(
        `UPDATE tickets
         SET status = ?, sla_breached_at = ?, first_response_at = ?, sla_due_at = ?,
             priority = ?, assignee_user_id = ?, team = ?, area = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        next.status,
        next.sla_breached_at,
        next.first_response_at,
        next.sla_due_at,
        next.priority,
        next.assignee_user_id,
        next.team,
        next.area,
        next.updated_at,
        ticketId,
      );
      return next;
    },
    async listMessages(tenantId, ticketId) {
      return db
        .prepare(
          `SELECT * FROM ticket_messages WHERE tenant_id = ? AND ticket_id = ? ORDER BY created_at ASC`,
        )
        .all(tenantId, ticketId) as TicketMessage[];
    },
    async addMessage(input) {
      const ticket = await this.findForTenant(input.tenantId, input.ticketId);
      if (!ticket) {
        throw Object.assign(new Error('Ticket not found.'), {
          statusCode: 404,
          code: 'NOT_FOUND',
        });
      }
      const now = new Date().toISOString();
      const row: TicketMessage = {
        id: ulid(),
        ticket_id: input.ticketId,
        tenant_id: input.tenantId,
        author_id: input.authorId,
        body: input.body,
        created_at: now,
      };
      db.prepare(
        `INSERT INTO ticket_messages (id, ticket_id, tenant_id, author_id, body, created_at)
         VALUES (@id, @ticket_id, @tenant_id, @author_id, @body, @created_at)`,
      ).run(row);
      db.prepare(`UPDATE tickets SET updated_at = ? WHERE id = ?`).run(now, input.ticketId);
      return row;
    },
    async listOverdueFirstResponse(tenantId, nowIso) {
      return (db
        .prepare(
          `SELECT * FROM tickets
           WHERE tenant_id = ?
             AND status = 'open'
             AND first_response_at IS NULL
             AND sla_due_at IS NOT NULL
             AND sla_due_at < ?
           ORDER BY sla_due_at ASC`,
        )
        .all(tenantId, nowIso) as TicketRow[]).map(normalizeTicket);
    },
    async eraseSubject(userId) {
      const uid = Number(userId);
      if (!Number.isInteger(uid) || uid < 1) {
        return {
          messages_redacted: 0,
          tickets_redacted: 0,
          assignees_cleared: 0,
        };
      }
      const erased = '[erased]';
      const now = new Date().toISOString();
      const messages = db
        .prepare(
          `UPDATE ticket_messages SET body = ? WHERE author_id = ? AND body != ?`,
        )
        .run(erased, uid, erased);
      const tickets = db
        .prepare(
          `UPDATE tickets
           SET subject = ?, description = '', updated_at = ?
           WHERE created_by = ? AND subject != ?`,
        )
        .run(erased, now, uid, erased);
      const assignees = db
        .prepare(
          `UPDATE tickets SET assignee_user_id = NULL, updated_at = ?
           WHERE assignee_user_id = ?`,
        )
        .run(now, uid);
      return {
        messages_redacted: Number(messages.changes ?? 0),
        tickets_redacted: Number(tickets.changes ?? 0),
        assignees_cleared: Number(assignees.changes ?? 0),
      };
    },
    async close() {
      db.close();
    },
  };
}

function normalizeTicket(row: TicketRow): TicketRow {
  return {
    ...row,
    description: row.description ?? '',
    theme: (row.theme ?? 'general') as TicketTheme,
    priority: (row.priority ?? 'normal') as TicketPriority,
    assignee_user_id:
      row.assignee_user_id === undefined || row.assignee_user_id === null
        ? null
        : Number(row.assignee_user_id),
    first_response_at: row.first_response_at ?? null,
    team: row.team ?? null,
    area: row.area ?? null,
  };
}
