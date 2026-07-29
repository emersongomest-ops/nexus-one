import postgres from 'postgres';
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
  sla_due_at TIMESTAMPTZ,
  sla_breached_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_tenant_status_idx ON tickets (tenant_id, status);
`;

export async function openPgStore(databaseUrl: string): Promise<TicketStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);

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
      await sql`
        INSERT INTO tickets
          (id, tenant_id, created_by, subject, status, sla_due_at, sla_breached_at, created_at, updated_at)
        VALUES
          (${row.id}, ${row.tenant_id}, ${row.created_by}, ${row.subject}, ${row.status},
           ${row.sla_due_at}, ${row.sla_breached_at}, ${row.created_at}, ${row.updated_at})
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
      return rows.map(normalizeRow);
    },
    async findForTenant(tenantId, ticketId) {
      const rows = await sql<TicketRow[]>`
        SELECT * FROM tickets WHERE tenant_id = ${tenantId} AND id = ${ticketId}
      `;
      return rows[0] ? normalizeRow(rows[0]) : null;
    },
    async updateStatus(ticketId, status: TicketStatus, slaBreachedAt) {
      const updatedAt = new Date().toISOString();
      await sql`
        UPDATE tickets
        SET status = ${status}, sla_breached_at = ${slaBreachedAt}, updated_at = ${updatedAt}
        WHERE id = ${ticketId}
      `;
      const rows = await sql<TicketRow[]>`SELECT * FROM tickets WHERE id = ${ticketId}`;
      return normalizeRow(rows[0]!);
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}

function normalizeRow(row: TicketRow): TicketRow {
  return {
    ...row,
    sla_due_at: row.sla_due_at ? new Date(row.sla_due_at).toISOString() : null,
    sla_breached_at: row.sla_breached_at ? new Date(row.sla_breached_at).toISOString() : null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}
