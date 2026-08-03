import postgres from 'postgres';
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
  sla_due_at TIMESTAMPTZ,
  sla_breached_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ,
  team TEXT,
  area TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_tenant_status_idx ON tickets (tenant_id, status);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  author_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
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
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS boards_tenant_idx ON boards (tenant_id, created_at);

CREATE TABLE IF NOT EXISTS board_columns (
  id TEXT PRIMARY KEY NOT NULL,
  board_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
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
  due_at TIMESTAMPTZ,
  priority TEXT NOT NULL DEFAULT 'normal',
  created_by INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS board_cards_board_idx ON board_cards (tenant_id, board_id, column_id, position);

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
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  cancelled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS gmuds_tenant_idx ON gmuds (tenant_id, created_at);
`;

const MIGRATE = `
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'general';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assignee_user_id INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS team TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS area TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS number TEXT;
ALTER TABLE board_cards ADD COLUMN IF NOT EXISTS assignee_user_id INTEGER;
ALTER TABLE board_cards ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ;
ALTER TABLE board_cards ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';
`;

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
    created_at: new Date(String(row.created_at)).toISOString(),
    updated_at: new Date(String(row.updated_at)).toISOString(),
    cancelled_at: row.cancelled_at
      ? new Date(String(row.cancelled_at)).toISOString()
      : null,
  };
}

function conflict(message: string, code: string): Error {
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

async function allocateNumber(
  sql: postgres.Sql,
  tenantId: string,
  prefix: SequencePrefix,
  year: number = utcYear(),
): Promise<string> {
  const rows = await sql<{ last_value: number }[]>`
    INSERT INTO number_sequences (tenant_id, prefix, year, last_value)
    VALUES (${tenantId}, ${prefix}, ${year}, 1)
    ON CONFLICT (tenant_id, prefix, year)
    DO UPDATE SET last_value = number_sequences.last_value + 1
    RETURNING last_value
  `;
  return formatEntityNumber(prefix, year, rows[0]!.last_value);
}

export async function openPgStore(databaseUrl: string): Promise<TiStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);
  await sql.unsafe(MIGRATE);

  const store: TiStore = {
    async backfillTicketNumbers() {
      const rows = await sql<
        Array<{ id: string; tenant_id: string; created_at: string }>
      >`
        SELECT id, tenant_id, created_at FROM tickets
        WHERE number IS NULL OR number = ''
        ORDER BY created_at ASC
      `;
      let n = 0;
      for (const row of rows) {
        const year = utcYear(new Date(row.created_at));
        const number = await allocateNumber(sql, row.tenant_id, 'TK', year);
        await sql`UPDATE tickets SET number = ${number} WHERE id = ${row.id}`;
        n += 1;
      }
      return n;
    },

    async create(input) {
      const now = new Date().toISOString();
      const number = await allocateNumber(sql, input.tenantId, 'TK');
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
      await sql`
        INSERT INTO tickets
          (id, tenant_id, number, created_by, subject, description, theme, status, priority, assignee_user_id,
           team, area, sla_due_at, sla_breached_at, first_response_at, created_at, updated_at)
        VALUES
          (${row.id}, ${row.tenant_id}, ${row.number}, ${row.created_by}, ${row.subject}, ${row.description}, ${row.theme},
           ${row.status}, ${row.priority}, ${row.assignee_user_id},
           ${row.team}, ${row.area}, ${row.sla_due_at}, ${row.sla_breached_at}, ${row.first_response_at}, ${row.created_at}, ${row.updated_at})
      `;
      return row;
    },

    async listByTenant(tenantId, limit = 100) {
      const rows = await sql<TicketRow[]>`
        SELECT * FROM tickets
        WHERE tenant_id = ${tenantId}
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
      return rows.map(normalizeTicket);
    },

    async findForTenant(tenantId, ticketId) {
      const rows = await sql<TicketRow[]>`
        SELECT * FROM tickets WHERE tenant_id = ${tenantId} AND id = ${ticketId}
      `;
      return rows[0] ? normalizeTicket(rows[0]) : null;
    },

    async updateStatus(ticketId, status: TicketStatus, slaBreachedAt) {
      return this.updateFields(ticketId, { status, slaBreachedAt });
    },

    async updateFields(ticketId, fields) {
      const rows = await sql<TicketRow[]>`SELECT * FROM tickets WHERE id = ${ticketId}`;
      const current = normalizeTicket(rows[0]!);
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
      await sql`
        UPDATE tickets
        SET status = ${next.status},
            sla_breached_at = ${next.sla_breached_at},
            first_response_at = ${next.first_response_at},
            sla_due_at = ${next.sla_due_at},
            priority = ${next.priority},
            assignee_user_id = ${next.assignee_user_id},
            team = ${next.team},
            area = ${next.area},
            updated_at = ${next.updated_at}
        WHERE id = ${ticketId}
      `;
      return next;
    },

    async listMessages(tenantId, ticketId) {
      const rows = await sql<TicketMessage[]>`
        SELECT * FROM ticket_messages
        WHERE tenant_id = ${tenantId} AND ticket_id = ${ticketId}
        ORDER BY created_at ASC
      `;
      return rows.map(normalizeMessage);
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
      await sql`
        INSERT INTO ticket_messages (id, ticket_id, tenant_id, author_id, body, created_at)
        VALUES (${row.id}, ${row.ticket_id}, ${row.tenant_id}, ${row.author_id}, ${row.body}, ${row.created_at})
      `;
      await sql`
        UPDATE tickets SET updated_at = ${now} WHERE id = ${input.ticketId}
      `;
      return row;
    },

    async listOverdueFirstResponse(tenantId, nowIso) {
      const rows = await sql<TicketRow[]>`
        SELECT * FROM tickets
        WHERE tenant_id = ${tenantId}
          AND status = 'open'
          AND first_response_at IS NULL
          AND sla_due_at IS NOT NULL
          AND sla_due_at < ${nowIso}
        ORDER BY sla_due_at ASC
      `;
      return rows.map(normalizeTicket);
    },

    async listTenantIdsWithOpenTickets() {
      const rows = await sql<Array<{ tenant_id: string }>>`
        SELECT DISTINCT tenant_id FROM tickets WHERE status IN ('open', 'gmud')
      `;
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
      const messages = await sql`
        UPDATE ticket_messages
        SET body = ${erased}
        WHERE author_id = ${uid} AND body <> ${erased}
      `;
      const tickets = await sql`
        UPDATE tickets
        SET subject = ${erased}, description = '', updated_at = ${now}
        WHERE created_by = ${uid} AND subject <> ${erased}
      `;
      const assignees = await sql`
        UPDATE tickets
        SET assignee_user_id = NULL, updated_at = ${now}
        WHERE assignee_user_id = ${uid}
      `;
      return {
        messages_redacted: Number(messages.count ?? 0),
        tickets_redacted: Number(tickets.count ?? 0),
        assignees_cleared: Number(assignees.count ?? 0),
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
      await sql.begin(async (tx) => {
        await tx`
          INSERT INTO boards (id, tenant_id, name, description, created_by, created_at, updated_at)
          VALUES (${row.id}, ${row.tenant_id}, ${row.name}, ${row.description}, ${row.created_by}, ${row.created_at}, ${row.updated_at})
        `;
        if (input.withDefaultColumns !== false) {
          const defaults = ['Todo', 'Doing', 'Done'];
          for (let i = 0; i < defaults.length; i += 1) {
            await tx`
              INSERT INTO board_columns
                (id, board_id, tenant_id, name, position, created_at, updated_at)
              VALUES (${ulid()}, ${row.id}, ${input.tenantId}, ${defaults[i]!}, ${i}, ${now}, ${now})
            `;
          }
        }
      });
      return row;
    },

    async listBoards(tenantId, limit = 50) {
      return await sql<BoardRow[]>`
        SELECT * FROM boards WHERE tenant_id = ${tenantId}
        ORDER BY created_at DESC LIMIT ${limit}
      `;
    },

    async findBoard(tenantId, boardId) {
      const rows = await sql<BoardRow[]>`
        SELECT * FROM boards WHERE tenant_id = ${tenantId} AND id = ${boardId}
      `;
      return rows[0] ?? null;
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
      await sql`
        UPDATE boards SET name = ${next.name}, description = ${next.description},
          updated_at = ${next.updated_at}
        WHERE id = ${boardId} AND tenant_id = ${tenantId}
      `;
      return next;
    },

    async deleteBoard(tenantId, boardId) {
      await sql`DELETE FROM board_cards WHERE tenant_id = ${tenantId} AND board_id = ${boardId}`;
      await sql`DELETE FROM board_columns WHERE tenant_id = ${tenantId} AND board_id = ${boardId}`;
      const result = await sql`
        DELETE FROM boards WHERE tenant_id = ${tenantId} AND id = ${boardId}
      `;
      return Number(result.count ?? 0) > 0;
    },

    async createColumn(input) {
      const board = await this.findBoard(input.tenantId, input.boardId);
      if (!board) throw notFound('Board not found.');
      const now = new Date().toISOString();
      let position = input.position;
      if (position === undefined) {
        const maxRows = await sql<Array<{ m: number }>>`
          SELECT COALESCE(MAX(position), -1) AS m FROM board_columns
          WHERE tenant_id = ${input.tenantId} AND board_id = ${input.boardId}
        `;
        position = Number(maxRows[0]?.m ?? -1) + 1;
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
      await sql`
        INSERT INTO board_columns
          (id, board_id, tenant_id, name, position, created_at, updated_at)
        VALUES
          (${row.id}, ${row.board_id}, ${row.tenant_id}, ${row.name}, ${row.position}, ${row.created_at}, ${row.updated_at})
      `;
      return row;
    },

    async listColumns(tenantId, boardId) {
      return await sql<BoardColumnRow[]>`
        SELECT * FROM board_columns
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId}
        ORDER BY position ASC, created_at ASC
      `;
    },

    async updateColumn(tenantId, boardId, columnId, fields) {
      const rows = await sql<BoardColumnRow[]>`
        SELECT * FROM board_columns
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId} AND id = ${columnId}
      `;
      const row = rows[0];
      if (!row) throw notFound('Column not found.');
      const next: BoardColumnRow = {
        ...row,
        name: fields.name ?? row.name,
        position: fields.position ?? row.position,
        updated_at: new Date().toISOString(),
      };
      await sql`
        UPDATE board_columns SET name = ${next.name}, position = ${next.position},
          updated_at = ${next.updated_at}
        WHERE id = ${columnId} AND tenant_id = ${tenantId} AND board_id = ${boardId}
      `;
      return next;
    },

    async deleteColumn(tenantId, boardId, columnId) {
      const cards = await sql<Array<{ c: string }>>`
        SELECT COUNT(*)::text AS c FROM board_cards
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId} AND column_id = ${columnId}
      `;
      if (Number(cards[0]?.c ?? 0) > 0) {
        throw conflict(
          'Cannot delete column with cards; move or delete cards first.',
          'COLUMN_NOT_EMPTY',
        );
      }
      const result = await sql`
        DELETE FROM board_columns
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId} AND id = ${columnId}
      `;
      return Number(result.count ?? 0) > 0;
    },

    async createCard(input) {
      const board = await this.findBoard(input.tenantId, input.boardId);
      if (!board) throw notFound('Board not found.');
      const cols = await sql<Array<{ id: string }>>`
        SELECT id FROM board_columns
        WHERE tenant_id = ${input.tenantId} AND board_id = ${input.boardId} AND id = ${input.columnId}
      `;
      if (!cols[0]) throw notFound('Column not found.');
      const now = new Date().toISOString();
      let position = input.position;
      if (position === undefined) {
        const maxRows = await sql<Array<{ m: number }>>`
          SELECT COALESCE(MAX(position), -1) AS m FROM board_cards
          WHERE tenant_id = ${input.tenantId} AND board_id = ${input.boardId}
            AND column_id = ${input.columnId}
        `;
        position = Number(maxRows[0]?.m ?? -1) + 1;
      }
      const number = await allocateNumber(sql, input.tenantId, 'KB');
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
      await sql`
        INSERT INTO board_cards
          (id, board_id, column_id, tenant_id, number, title, description, position, ticket_id,
           assignee_user_id, due_at, priority, created_by, created_at, updated_at)
        VALUES
          (${row.id}, ${row.board_id}, ${row.column_id}, ${row.tenant_id}, ${row.number}, ${row.title},
           ${row.description}, ${row.position}, ${row.ticket_id},
           ${row.assignee_user_id}, ${row.due_at}, ${row.priority},
           ${row.created_by}, ${row.created_at}, ${row.updated_at})
      `;
      return row;
    },

    async listCards(tenantId, boardId) {
      const rows = await sql<BoardCardRow[]>`
        SELECT * FROM board_cards
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId}
        ORDER BY column_id ASC, position ASC, created_at ASC
      `;
      return rows.map(normalizeBoardCard);
    },

    async findCard(tenantId, boardId, cardId) {
      const rows = await sql<BoardCardRow[]>`
        SELECT * FROM board_cards
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId} AND id = ${cardId}
      `;
      return rows[0] ? normalizeBoardCard(rows[0]) : null;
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
      await sql`
        UPDATE board_cards
        SET title = ${next.title}, description = ${next.description},
            ticket_id = ${next.ticket_id}, position = ${next.position},
            assignee_user_id = ${next.assignee_user_id}, due_at = ${next.due_at},
            priority = ${next.priority}, updated_at = ${next.updated_at}
        WHERE id = ${cardId} AND tenant_id = ${tenantId} AND board_id = ${boardId}
      `;
      return next;
    },

    async moveCard(input) {
      const current = await this.findCard(input.tenantId, input.boardId, input.cardId);
      if (!current) throw notFound('Card not found.');
      const cols = await sql<Array<{ id: string }>>`
        SELECT id FROM board_columns
        WHERE tenant_id = ${input.tenantId} AND board_id = ${input.boardId}
          AND id = ${input.columnId}
      `;
      if (!cols[0]) throw notFound('Column not found.');
      let position = input.position;
      if (position === undefined) {
        const maxRows = await sql<Array<{ m: number }>>`
          SELECT COALESCE(MAX(position), -1) AS m FROM board_cards
          WHERE tenant_id = ${input.tenantId} AND board_id = ${input.boardId}
            AND column_id = ${input.columnId} AND id <> ${input.cardId}
        `;
        position = Number(maxRows[0]?.m ?? -1) + 1;
      }
      const next: BoardCardRow = {
        ...current,
        column_id: input.columnId,
        position,
        updated_at: new Date().toISOString(),
      };
      await sql`
        UPDATE board_cards
        SET column_id = ${next.column_id}, position = ${next.position},
            updated_at = ${next.updated_at}
        WHERE id = ${input.cardId} AND tenant_id = ${input.tenantId}
          AND board_id = ${input.boardId}
      `;
      return next;
    },

    async deleteCard(tenantId, boardId, cardId) {
      const result = await sql`
        DELETE FROM board_cards
        WHERE tenant_id = ${tenantId} AND board_id = ${boardId} AND id = ${cardId}
      `;
      return Number(result.count ?? 0) > 0;
    },

    async createGmud(input) {
      const ids = [...new Set(input.approverUserIds.filter((id) => Number.isInteger(id) && id > 0))];
      if (ids.length < 1) {
        throw conflict('At least one approver is required.', 'GMUD_APPROVERS_REQUIRED');
      }
      const now = new Date().toISOString();
      const number = await allocateNumber(sql, input.tenantId, 'GM');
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
      await sql`
        INSERT INTO gmuds
          (id, tenant_id, number, stage, requesting_area, description,
           impl_team_ids, impl_user_ids, linked_ticket_ids, linked_card_ids,
           approvers, planning, created_by, created_at, updated_at, cancelled_at)
        VALUES
          (${row.id}, ${row.tenant_id}, ${row.number}, ${row.stage}, ${row.requesting_area},
           ${row.description}, ${JSON.stringify(row.impl_team_ids)}, ${JSON.stringify(row.impl_user_ids)},
           ${JSON.stringify(row.linked_ticket_ids)}, ${JSON.stringify(row.linked_card_ids)},
           ${JSON.stringify(row.approvers)}, ${JSON.stringify(row.planning)},
           ${row.created_by}, ${row.created_at}, ${row.updated_at}, ${row.cancelled_at})
      `;
      return row;
    },

    async listGmuds(tenantId, limit = 100) {
      const rows = await sql<Array<Record<string, unknown>>>`
        SELECT * FROM gmuds WHERE tenant_id = ${tenantId}
        ORDER BY created_at DESC LIMIT ${limit}
      `;
      return rows.map(normalizeGmud);
    },

    async findGmud(tenantId, gmudId) {
      const rows = await sql<Array<Record<string, unknown>>>`
        SELECT * FROM gmuds WHERE tenant_id = ${tenantId} AND id = ${gmudId}
      `;
      return rows[0] ? normalizeGmud(rows[0]) : null;
    },

    async updateGmud(tenantId, gmudId, fields) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada' || current.stage === 'encerrada') {
        throw conflict('Cannot edit a closed GMUD.', 'GMUD_CLOSED');
      }
      let approvers = current.approvers;
      if (fields.approverUserIds !== undefined) {
        if (allApproversApproved(current.approvers) || current.stage !== 'aguardando_aprovacao') {
          throw conflict(
            'Approvers can only be edited before all approvals are in.',
            'GMUD_APPROVERS_LOCKED',
          );
        }
        const ids = [
          ...new Set(fields.approverUserIds.filter((id) => Number.isInteger(id) && id > 0)),
        ];
        if (ids.length < 1) {
          throw conflict('At least one approver is required.', 'GMUD_APPROVERS_REQUIRED');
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
      await sql`
        UPDATE gmuds SET
          requesting_area = ${next.requesting_area},
          description = ${next.description},
          impl_team_ids = ${JSON.stringify(next.impl_team_ids)},
          impl_user_ids = ${JSON.stringify(next.impl_user_ids)},
          linked_ticket_ids = ${JSON.stringify(next.linked_ticket_ids)},
          linked_card_ids = ${JSON.stringify(next.linked_card_ids)},
          approvers = ${JSON.stringify(next.approvers)},
          planning = ${JSON.stringify(next.planning)},
          updated_at = ${next.updated_at}
        WHERE id = ${gmudId} AND tenant_id = ${tenantId}
      `;
      return next;
    },

    async approveGmud(tenantId, gmudId, userId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') {
        throw conflict('Cannot approve a cancelled GMUD.', 'GMUD_CANCELLED');
      }
      if (current.stage !== 'aguardando_aprovacao') {
        throw conflict('GMUD is not awaiting approval.', 'GMUD_NOT_AWAITING');
      }
      const idx = current.approvers.findIndex((a) => a.user_id === userId);
      if (idx < 0) {
        throw conflict('User is not an approver on this GMUD.', 'GMUD_NOT_APPROVER');
      }
      const now = new Date().toISOString();
      const approvers = current.approvers.map((a, i) =>
        i === idx ? { ...a, approved: true, approved_at: a.approved_at ?? now } : a,
      );
      const stage: GmudStage = allApproversApproved(approvers)
        ? 'aprovado'
        : 'aguardando_aprovacao';
      const next: GmudRow = { ...current, approvers, stage, updated_at: now };
      await sql`
        UPDATE gmuds SET approvers = ${JSON.stringify(next.approvers)},
          stage = ${next.stage}, updated_at = ${next.updated_at}
        WHERE id = ${gmudId} AND tenant_id = ${tenantId}
      `;
      return next;
    },

    async advanceGmud(tenantId, gmudId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') {
        throw conflict('Cannot advance a cancelled GMUD.', 'GMUD_CANCELLED');
      }
      if (current.stage === 'aguardando_aprovacao') {
        throw conflict(
          'Cannot advance until all approvers have approved.',
          'GMUD_APPROVALS_PENDING',
        );
      }
      const nextStage = nextGmudStage(current.stage);
      if (!nextStage) {
        throw conflict('GMUD cannot advance further.', 'GMUD_TERMINAL');
      }
      const next: GmudRow = {
        ...current,
        stage: nextStage,
        updated_at: new Date().toISOString(),
      };
      await sql`
        UPDATE gmuds SET stage = ${next.stage}, updated_at = ${next.updated_at}
        WHERE id = ${gmudId} AND tenant_id = ${tenantId}
      `;
      return next;
    },

    async cancelGmud(tenantId, gmudId) {
      const current = await this.findGmud(tenantId, gmudId);
      if (!current) throw notFound('GMUD not found.');
      if (current.stage === 'cancelada') return current;
      if (current.stage === 'encerrada') {
        throw conflict('Cannot cancel an encerrada GMUD.', 'GMUD_CLOSED');
      }
      const now = new Date().toISOString();
      const next: GmudRow = {
        ...current,
        stage: 'cancelada',
        cancelled_at: now,
        updated_at: now,
      };
      await sql`
        UPDATE gmuds SET stage = ${next.stage}, cancelled_at = ${next.cancelled_at},
          updated_at = ${next.updated_at}
        WHERE id = ${gmudId} AND tenant_id = ${tenantId}
      `;
      return next;
    },

    async close() {
      await sql.end({ timeout: 5 });
    },
  };

  await store.backfillTicketNumbers();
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
    sla_due_at: row.sla_due_at ? new Date(row.sla_due_at).toISOString() : null,
    sla_breached_at: row.sla_breached_at
      ? new Date(row.sla_breached_at).toISOString()
      : null,
    first_response_at: row.first_response_at
      ? new Date(row.first_response_at).toISOString()
      : null,
    team: row.team ?? null,
    area: row.area ?? null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

function normalizeMessage(row: TicketMessage): TicketMessage {
  return {
    ...row,
    created_at: new Date(row.created_at).toISOString(),
  };
}
