import postgres from 'postgres';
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
`;

const MIGRATE = `
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'general';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assignee_user_id INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS team TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS area TEXT;
`;

export async function openPgStore(databaseUrl: string): Promise<TicketStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);
  await sql.unsafe(MIGRATE);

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
      await sql`
        INSERT INTO tickets
          (id, tenant_id, created_by, subject, description, theme, status, priority, assignee_user_id,
           team, area, sla_due_at, sla_breached_at, first_response_at, created_at, updated_at)
        VALUES
          (${row.id}, ${row.tenant_id}, ${row.created_by}, ${row.subject}, ${row.description}, ${row.theme},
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
    async close() {
      await sql.end({ timeout: 5 });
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
