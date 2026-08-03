import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { ulid } from 'ulid';
import type { BoardCardRow, BoardColumnRow, BoardRow } from './boardTypes.js';
import {
  allApproversApproved,
  nextGmudStage,
  type GmudApprover,
  type GmudPlanning,
  type GmudRow,
  type GmudStage,
} from './gmudTypes.js';
import {
  formatEntityNumber,
  utcYear,
  type SequencePrefix,
} from './sequence.js';
import type { TiStore } from './tiStore.js';
import type {
  TicketMessage,
  TicketPriority,
  TicketRow,
  TicketStatus,
  TicketTheme,
} from './types.js';

const DDL = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  number TEXT,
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
CREATE UNIQUE INDEX IF NOT EXISTS tickets_tenant_number_idx
  ON tickets (tenant_id, number) WHERE number IS NOT NULL AND number != '';

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  author_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ticket_messages_ticket_idx ON ticket_messages (tenant_id, ticket_id, created_at);

CREATE TABLE IF NOT EXISTS number_sequences (
  tenant_id TEXT NOT NULL,
  prefix TEXT NOT NULL,
  year INTEGER NOT NULL,
  last_value INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, prefix, year)
);

CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS boards_tenant_idx ON boards (tenant_id, created_at);

CREATE TABLE IF NOT EXISTS board_columns (
  id TEXT PRIMARY KEY NOT NULL,
  board_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS board_columns_board_idx ON board_columns (tenant_id, board_id, position);

CREATE TABLE IF NOT EXISTS board_cards (
  id TEXT PRIMARY KEY NOT NULL,
  board_id TEXT NOT NULL,
  column_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  number TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  ticket_id TEXT,
  assignee_user_id INTEGER,
  due_at TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS board_cards_board_idx ON board_cards (tenant_id, board_id, column_id, position);
CREATE UNIQUE INDEX IF NOT EXISTS board_cards_tenant_number_idx ON board_cards (tenant_id, number);

CREATE TABLE IF NOT EXISTS gmuds (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  number TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'aguardando_aprovacao',
  requesting_area TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  impl_team_ids TEXT NOT NULL DEFAULT '[]',
  impl_user_ids TEXT NOT NULL DEFAULT '[]',
  linked_ticket_ids TEXT NOT NULL DEFAULT '[]',
  linked_card_ids TEXT NOT NULL DEFAULT '[]',
  approvers TEXT NOT NULL DEFAULT '[]',
  planning TEXT NOT NULL DEFAULT '{}',
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS gmuds_tenant_idx ON gmuds (tenant_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS gmuds_tenant_number_idx ON gmuds (tenant_id, number);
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
  if (!names.has('number')) {
    db.exec(`ALTER TABLE tickets ADD COLUMN number TEXT`);
  }

  const cardCols = db
    .prepare(`PRAGMA table_info(board_cards)`)
    .all() as Array<{ name: string }>;
  const cardNames = new Set(cardCols.map((c) => c.name));
  if (!cardNames.has('assignee_user_id')) {
    db.exec(`ALTER TABLE board_cards ADD COLUMN assignee_user_id INTEGER`);
  }
  if (!cardNames.has('due_at')) {
    db.exec(`ALTER TABLE board_cards ADD COLUMN due_at TEXT`);
  }
  if (!cardNames.has('priority')) {
    db.exec(
      `ALTER TABLE board_cards ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal'`,
    );
  }
}

function allocateNumber(
  db: Database.Database,
  tenantId: string,
  prefix: SequencePrefix,
  year: number = utcYear(),
): string {
  const row = db
    .prepare(
      `INSERT INTO number_sequences (tenant_id, prefix, year, last_value)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(tenant_id, prefix, year)
       DO UPDATE SET last_value = last_value + 1
       RETURNING last_value`,
    )
    .get(tenantId, prefix, year) as { last_value: number };
  return formatEntityNumber(prefix, year, row.last_value);
}

function parseJsonArray<T>(raw: string | null | undefined, fallback: T[] = []): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function parsePlanning(raw: string | null | undefined): GmudPlanning {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as GmudPlanning)
      : {};
  } catch {
    return {};
  }
}

function normalizeGmud(row: Record<string, unknown>): GmudRow {
  return {
    id: String(row.id),
    tenant_id: String(row.tenant_id),
    number: String(row.number),
    stage: row.stage as GmudStage,
    requesting_area: String(row.requesting_area ?? ''),
    description: String(row.description ?? ''),
    impl_team_ids: parseJsonArray<string>(row.impl_team_ids as string),
    impl_user_ids: parseJsonArray<number>(row.impl_user_ids as string).map(Number),
    linked_ticket_ids: parseJsonArray<string>(row.linked_ticket_ids as string),
    linked_card_ids: parseJsonArray<string>(row.linked_card_ids as string),
    approvers: parseJsonArray<GmudApprover>(row.approvers as string),
    planning: parsePlanning(row.planning as string),
    created_by: Number(row.created_by),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    cancelled_at: row.cancelled_at ? String(row.cancelled_at) : null,
  };
}

function gmudConflict(message: string, code: string): Error {
  return Object.assign(new Error(message), { statusCode: 422, code });
}

function notFound(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 404, code: 'NOT_FOUND' });
}

function normalizeBoardCard(row: BoardCardRow): BoardCardRow {
  const priority = row.priority;
  const ok =
    priority === 'low' ||
    priority === 'normal' ||
    priority === 'high' ||
    priority === 'urgent';
  return {
    ...row,
    assignee_user_id: row.assignee_user_id ?? null,
    due_at: row.due_at ?? null,
    priority: ok ? priority : 'normal',
  };
}

export function openSqliteStore(databasePath: string): TiStore {
  if (databasePath !== ':memory:') {
    const dir = path.dirname(path.resolve(databasePath));
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.exec(DDL);
  migrateColumns(db);

  const store: TiStore = {
    async backfillTicketNumbers() {
      const rows = db
        .prepare(
          `SELECT id, tenant_id, created_at FROM tickets
           WHERE number IS NULL OR number = ''
           ORDER BY created_at ASC`,
        )
        .all() as Array<{ id: string; tenant_id: string; created_at: string }>;
      let n = 0;
      const tx = db.transaction(() => {
        for (const row of rows) {
          const year = utcYear(new Date(row.created_at));
          const number = allocateNumber(db, row.tenant_id, 'TK', year);
          db.prepare(`UPDATE tickets SET number = ? WHERE id = ?`).run(number, row.id);
          n += 1;
        }
      });
      tx();
      return n;
    },

    async create(input) {
      const now = new Date().toISOString();
      const number = allocateNumber(db, input.tenantId, 'TK');
      const row: TicketRow = {
        id: ulid(),
        tenant_id: input.tenantId,
        number,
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
          (id, tenant_id, number, created_by, subject, description, theme, status, priority, assignee_user_id,
           team, area, sla_due_at, sla_breached_at, first_response_at, created_at, updated_at)
         VALUES
          (@id, @tenant_id, @number, @created_by, @subject, @description, @theme, @status, @priority, @assignee_user_id,
           @team, @area, @sla_due_at, @sla_breached_at, @first_response_at, @created_at, @updated_at)`,
      ).run(row);
      return row;
    },

    async listByTenant(tenantId, limit = 100) {
      return (
        db
          .prepare(
            `SELECT * FROM tickets WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
          )
          .all(tenantId, limit) as TicketRow[]
      ).map(normalizeTicket);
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
      return (
        db
          .prepare(
            `SELECT * FROM tickets
             WHERE tenant_id = ?
               AND status = 'open'
               AND first_response_at IS NULL
               AND sla_due_at IS NOT NULL
               AND sla_due_at < ?
             ORDER BY sla_due_at ASC`,
          )
          .all(tenantId, nowIso) as TicketRow[]
      ).map(normalizeTicket);
    },

    async listTenantIdsWithOpenTickets() {
      const rows = db
        .prepare(
          `SELECT DISTINCT tenant_id FROM tickets WHERE status IN ('open', 'gmud')`,
        )
        .all() as Array<{ tenant_id: string }>;
      return rows.map((r) => r.tenant_id);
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

    async createBoard(input) {
      const now = new Date().toISOString();
      const row: BoardRow = {
        id: ulid(),
        tenant_id: input.tenantId,
        name: input.name,
        description: input.description ?? '',
        created_by: input.userId,
        created_at: now,
        updated_at: now,
      };
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO boards (id, tenant_id, name, description, created_by, created_at, updated_at)
           VALUES (@id, @tenant_id, @name, @description, @created_by, @created_at, @updated_at)`,
        ).run(row);
        if (input.withDefaultColumns !== false) {
          const defaults = ['Todo', 'Doing', 'Done'];
          for (let i = 0; i < defaults.length; i += 1) {
            db.prepare(
              `INSERT INTO board_columns
               (id, board_id, tenant_id, name, position, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ).run(ulid(), row.id, input.tenantId, defaults[i], i, now, now);
          }
        }
      });
      tx();
      return row;
    },

    async listBoards(tenantId, limit = 50) {
      return db
        .prepare(
          `SELECT * FROM boards WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
        )
        .all(tenantId, limit) as BoardRow[];
    },

    async findBoard(tenantId, boardId) {
      const row = db
        .prepare(`SELECT * FROM boards WHERE tenant_id = ? AND id = ?`)
        .get(tenantId, boardId) as BoardRow | undefined;
      return row ?? null;
    },

    async updateBoard(tenantId, boardId, fields) {
      const current = await this.findBoard(tenantId, boardId);
      if (!current) throw notFound('Board not found.');
      const next: BoardRow = {
        ...current,
        name: fields.name ?? current.name,
        description:
          fields.description !== undefined ? fields.description : current.description,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE boards SET name = ?, description = ?, updated_at = ? WHERE id = ? AND tenant_id = ?`,
      ).run(next.name, next.description, next.updated_at, boardId, tenantId);
      return next;
    },

    async deleteBoard(tenantId, boardId) {
      const tx = db.transaction(() => {
        db.prepare(
          `DELETE FROM board_cards WHERE tenant_id = ? AND board_id = ?`,
        ).run(tenantId, boardId);
        db.prepare(
          `DELETE FROM board_columns WHERE tenant_id = ? AND board_id = ?`,
        ).run(tenantId, boardId);
        return db
          .prepare(`DELETE FROM boards WHERE tenant_id = ? AND id = ?`)
          .run(tenantId, boardId);
      });
      const result = tx();
      return Number(result.changes ?? 0) > 0;
    },

    async createColumn(input) {
      const board = await this.findBoard(input.tenantId, input.boardId);
      if (!board) throw notFound('Board not found.');
      const now = new Date().toISOString();
      let position = input.position;
      if (position === undefined) {
        const max = db
          .prepare(
            `SELECT COALESCE(MAX(position), -1) AS m FROM board_columns
             WHERE tenant_id = ? AND board_id = ?`,
          )
          .get(input.tenantId, input.boardId) as { m: number };
        position = max.m + 1;
      }
      const row: BoardColumnRow = {
        id: ulid(),
        board_id: input.boardId,
        tenant_id: input.tenantId,
        name: input.name,
        position,
        created_at: now,
        updated_at: now,
      };
      db.prepare(
        `INSERT INTO board_columns
         (id, board_id, tenant_id, name, position, created_at, updated_at)
         VALUES (@id, @board_id, @tenant_id, @name, @position, @created_at, @updated_at)`,
      ).run(row);
      return row;
    },

    async listColumns(tenantId, boardId) {
      return db
        .prepare(
          `SELECT * FROM board_columns
           WHERE tenant_id = ? AND board_id = ?
           ORDER BY position ASC, created_at ASC`,
        )
        .all(tenantId, boardId) as BoardColumnRow[];
    },

    async updateColumn(tenantId, boardId, columnId, fields) {
      const row = db
        .prepare(
          `SELECT * FROM board_columns WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .get(tenantId, boardId, columnId) as BoardColumnRow | undefined;
      if (!row) throw notFound('Column not found.');
      const next: BoardColumnRow = {
        ...row,
        name: fields.name ?? row.name,
        position: fields.position ?? row.position,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE board_columns SET name = ?, position = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND board_id = ?`,
      ).run(next.name, next.position, next.updated_at, columnId, tenantId, boardId);
      return next;
    },

    async deleteColumn(tenantId, boardId, columnId) {
      const cards = db
        .prepare(
          `SELECT COUNT(*) AS c FROM board_cards
           WHERE tenant_id = ? AND board_id = ? AND column_id = ?`,
        )
        .get(tenantId, boardId, columnId) as { c: number };
      if (cards.c > 0) {
        throw gmudConflict(
          'Cannot delete column with cards; move or delete cards first.',
          'COLUMN_NOT_EMPTY',
        );
      }
      const result = db
        .prepare(
          `DELETE FROM board_columns WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .run(tenantId, boardId, columnId);
      return Number(result.changes ?? 0) > 0;
    },

    async createCard(input) {
      const board = await this.findBoard(input.tenantId, input.boardId);
      if (!board) throw notFound('Board not found.');
      const col = db
        .prepare(
          `SELECT id FROM board_columns WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .get(input.tenantId, input.boardId, input.columnId) as { id: string } | undefined;
      if (!col) throw notFound('Column not found.');
      const now = new Date().toISOString();
      let position = input.position;
      if (position === undefined) {
        const max = db
          .prepare(
            `SELECT COALESCE(MAX(position), -1) AS m FROM board_cards
             WHERE tenant_id = ? AND board_id = ? AND column_id = ?`,
          )
          .get(input.tenantId, input.boardId, input.columnId) as { m: number };
        position = max.m + 1;
      }
      const number = allocateNumber(db, input.tenantId, 'KB');
      const row: BoardCardRow = {
        id: ulid(),
        board_id: input.boardId,
        column_id: input.columnId,
        tenant_id: input.tenantId,
        number,
        title: input.title,
        description: input.description ?? '',
        position,
        ticket_id: input.ticketId ?? null,
        assignee_user_id: input.assigneeUserId ?? null,
        due_at: input.dueAt ?? null,
        priority: input.priority ?? 'normal',
        created_by: input.userId,
        created_at: now,
        updated_at: now,
      };
      db.prepare(
        `INSERT INTO board_cards
         (id, board_id, column_id, tenant_id, number, title, description, position, ticket_id,
          assignee_user_id, due_at, priority, created_by, created_at, updated_at)
         VALUES
         (@id, @board_id, @column_id, @tenant_id, @number, @title, @description, @position, @ticket_id,
          @assignee_user_id, @due_at, @priority, @created_by, @created_at, @updated_at)`,
      ).run(row);
      return row;
    },

    async listCards(tenantId, boardId) {
      return (
        db
          .prepare(
            `SELECT * FROM board_cards
           WHERE tenant_id = ? AND board_id = ?
           ORDER BY column_id ASC, position ASC, created_at ASC`,
          )
          .all(tenantId, boardId) as BoardCardRow[]
      ).map(normalizeBoardCard);
    },

    async findCard(tenantId, boardId, cardId) {
      const row = db
        .prepare(
          `SELECT * FROM board_cards WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .get(tenantId, boardId, cardId) as BoardCardRow | undefined;
      return row ? normalizeBoardCard(row) : null;
    },

    async updateCard(tenantId, boardId, cardId, fields) {
      const current = await this.findCard(tenantId, boardId, cardId);
      if (!current) throw notFound('Card not found.');
      const next: BoardCardRow = {
        ...current,
        title: fields.title ?? current.title,
        description:
          fields.description !== undefined ? fields.description : current.description,
        ticket_id:
          fields.ticketId !== undefined ? fields.ticketId : current.ticket_id,
        position: fields.position ?? current.position,
        assignee_user_id:
          fields.assigneeUserId !== undefined
            ? fields.assigneeUserId
            : current.assignee_user_id,
        due_at: fields.dueAt !== undefined ? fields.dueAt : current.due_at,
        priority: fields.priority ?? current.priority,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE board_cards
         SET title = ?, description = ?, ticket_id = ?, position = ?,
             assignee_user_id = ?, due_at = ?, priority = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND board_id = ?`,
      ).run(
        next.title,
        next.description,
        next.ticket_id,
        next.position,
        next.assignee_user_id,
        next.due_at,
        next.priority,
        next.updated_at,
        cardId,
        tenantId,
        boardId,
      );
      return next;
    },

    async moveCard(input) {
      const current = await this.findCard(input.tenantId, input.boardId, input.cardId);
      if (!current) throw notFound('Card not found.');
      const col = db
        .prepare(
          `SELECT id FROM board_columns WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .get(input.tenantId, input.boardId, input.columnId) as { id: string } | undefined;
      if (!col) throw notFound('Column not found.');
      let position = input.position;
      if (position === undefined) {
        const max = db
          .prepare(
            `SELECT COALESCE(MAX(position), -1) AS m FROM board_cards
             WHERE tenant_id = ? AND board_id = ? AND column_id = ? AND id != ?`,
          )
          .get(
            input.tenantId,
            input.boardId,
            input.columnId,
            input.cardId,
          ) as { m: number };
        position = max.m + 1;
      }
      const next: BoardCardRow = {
        ...current,
        column_id: input.columnId,
        position,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE board_cards SET column_id = ?, position = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND board_id = ?`,
      ).run(
        next.column_id,
        next.position,
        next.updated_at,
        input.cardId,
        input.tenantId,
        input.boardId,
      );
      return next;
    },

    async deleteCard(tenantId, boardId, cardId) {
      const result = db
        .prepare(
          `DELETE FROM board_cards WHERE tenant_id = ? AND board_id = ? AND id = ?`,
        )
        .run(tenantId, boardId, cardId);
      return Number(result.changes ?? 0) > 0;
    },

    async createGmud(input) {
      const ids = [...new Set(input.approverUserIds.filter((id) => Number.isInteger(id) && id > 0))];
      if (ids.length < 1) {
        throw gmudConflict('At least one approver is required.', 'GMUD_APPROVERS_REQUIRED');
      }
      const now = new Date().toISOString();
      const number = allocateNumber(db, input.tenantId, 'GM');
      const approvers: GmudApprover[] = ids.map((user_id) => ({
        user_id,
        approved: false,
        approved_at: null,
      }));
      const row: GmudRow = {
        id: ulid(),
        tenant_id: input.tenantId,
        number,
        stage: 'aguardando_aprovacao',
        requesting_area: input.requestingArea,
        description: input.description,
        impl_team_ids: input.implTeamIds ?? [],
        impl_user_ids: input.implUserIds ?? [],
        linked_ticket_ids: input.linkedTicketIds ?? [],
        linked_card_ids: input.linkedCardIds ?? [],
        approvers,
        planning: input.planning ?? {},
        created_by: input.userId,
        created_at: now,
        updated_at: now,
        cancelled_at: null,
      };
      db.prepare(
        `INSERT INTO gmuds
         (id, tenant_id, number, stage, requesting_area, description,
          impl_team_ids, impl_user_ids, linked_ticket_ids, linked_card_ids,
          approvers, planning, created_by, created_at, updated_at, cancelled_at)
         VALUES
         (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        row.id,
        row.tenant_id,
        row.number,
        row.stage,
        row.requesting_area,
        row.description,
        JSON.stringify(row.impl_team_ids),
        JSON.stringify(row.impl_user_ids),
        JSON.stringify(row.linked_ticket_ids),
        JSON.stringify(row.linked_card_ids),
        JSON.stringify(row.approvers),
        JSON.stringify(row.planning),
        row.created_by,
        row.created_at,
        row.updated_at,
        row.cancelled_at,
      );
      return row;
    },

    async listGmuds(tenantId, limit = 100) {
      const rows = db
        .prepare(
          `SELECT * FROM gmuds WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`,
        )
        .all(tenantId, limit) as Array<Record<string, unknown>>;
      return rows.map(normalizeGmud);
    },

    async findGmud(tenantId, gmudId) {
      const row = db
        .prepare(`SELECT * FROM gmuds WHERE tenant_id = ? AND id = ?`)
        .get(tenantId, gmudId) as Record<string, unknown> | undefined;
      return row ? normalizeGmud(row) : null;
    },

    async updateGmud(tenantId, gmudId, fields) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada' || current.stage === 'encerrada') {
        throw gmudConflict('Cannot edit a closed GMUD.', 'GMUD_CLOSED');
      }
      let approvers = current.approvers;
      if (fields.approverUserIds !== undefined) {
        if (allApproversApproved(current.approvers) || current.stage !== 'aguardando_aprovacao') {
          throw gmudConflict(
            'Approvers can only be edited before all approvals are in.',
            'GMUD_APPROVERS_LOCKED',
          );
        }
        const ids = [
          ...new Set(fields.approverUserIds.filter((id) => Number.isInteger(id) && id > 0)),
        ];
        if (ids.length < 1) {
          throw gmudConflict('At least one approver is required.', 'GMUD_APPROVERS_REQUIRED');
        }
        const prev = new Map(current.approvers.map((a) => [a.user_id, a]));
        approvers = ids.map((user_id) => {
          const existing = prev.get(user_id);
          return existing ?? { user_id, approved: false, approved_at: null };
        });
      }
      const next: GmudRow = {
        ...current,
        requesting_area: fields.requestingArea ?? current.requesting_area,
        description: fields.description ?? current.description,
        impl_team_ids: fields.implTeamIds ?? current.impl_team_ids,
        impl_user_ids: fields.implUserIds ?? current.impl_user_ids,
        linked_ticket_ids: fields.linkedTicketIds ?? current.linked_ticket_ids,
        linked_card_ids: fields.linkedCardIds ?? current.linked_card_ids,
        planning: fields.planning ?? current.planning,
        approvers,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE gmuds SET
          requesting_area = ?, description = ?,
          impl_team_ids = ?, impl_user_ids = ?,
          linked_ticket_ids = ?, linked_card_ids = ?,
          approvers = ?, planning = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
      ).run(
        next.requesting_area,
        next.description,
        JSON.stringify(next.impl_team_ids),
        JSON.stringify(next.impl_user_ids),
        JSON.stringify(next.linked_ticket_ids),
        JSON.stringify(next.linked_card_ids),
        JSON.stringify(next.approvers),
        JSON.stringify(next.planning),
        next.updated_at,
        gmudId,
        tenantId,
      );
      return next;
    },

    async approveGmud(tenantId, gmudId, userId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') {
        throw gmudConflict('Cannot approve a cancelled GMUD.', 'GMUD_CANCELLED');
      }
      if (current.stage !== 'aguardando_aprovacao') {
        throw gmudConflict('GMUD is not awaiting approval.', 'GMUD_NOT_AWAITING');
      }
      const idx = current.approvers.findIndex((a) => a.user_id === userId);
      if (idx < 0) {
        throw gmudConflict('User is not an approver on this GMUD.', 'GMUD_NOT_APPROVER');
      }
      const now = new Date().toISOString();
      const approvers = current.approvers.map((a, i) =>
        i === idx ? { ...a, approved: true, approved_at: a.approved_at ?? now } : a,
      );
      const stage: GmudStage = allApproversApproved(approvers)
        ? 'aprovado'
        : 'aguardando_aprovacao';
      const next: GmudRow = {
        ...current,
        approvers,
        stage,
        updated_at: now,
      };
      db.prepare(
        `UPDATE gmuds SET approvers = ?, stage = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
      ).run(JSON.stringify(next.approvers), next.stage, next.updated_at, gmudId, tenantId);
      return next;
    },

    async advanceGmud(tenantId, gmudId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') {
        throw gmudConflict('Cannot advance a cancelled GMUD.', 'GMUD_CANCELLED');
      }
      if (current.stage === 'aguardando_aprovacao') {
        throw gmudConflict(
          'Cannot advance until all approvers have approved.',
          'GMUD_APPROVALS_PENDING',
        );
      }
      const nextStage = nextGmudStage(current.stage);
      if (!nextStage) {
        throw gmudConflict('GMUD cannot advance further.', 'GMUD_TERMINAL');
      }
      const next: GmudRow = {
        ...current,
        stage: nextStage,
        updated_at: new Date().toISOString(),
      };
      db.prepare(
        `UPDATE gmuds SET stage = ?, updated_at = ? WHERE id = ? AND tenant_id = ?`,
      ).run(next.stage, next.updated_at, gmudId, tenantId);
      return next;
    },

    async cancelGmud(tenantId, gmudId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') return current;
      if (current.stage === 'encerrada') {
        throw gmudConflict('Cannot cancel an encerrada GMUD.', 'GMUD_CLOSED');
      }
      const now = new Date().toISOString();
      const next: GmudRow = {
        ...current,
        stage: 'cancelada',
        cancelled_at: now,
        updated_at: now,
      };
      db.prepare(
        `UPDATE gmuds SET stage = ?, cancelled_at = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
      ).run(next.stage, next.cancelled_at, next.updated_at, gmudId, tenantId);
      return next;
    },

    async close() {
      db.close();
    },
  };

  // Backfill empty ticket numbers on open (idempotent).
  void store.backfillTicketNumbers();

  return store;
}

function normalizeTicket(row: TicketRow): TicketRow {
  return {
    ...row,
    number: row.number ?? '',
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
