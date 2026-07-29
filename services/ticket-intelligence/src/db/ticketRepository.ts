import { ulid } from 'ulid';
import type { SqliteDb } from './client.js';
import type { TicketRow, TicketStatus } from './types.js';

export class TicketRepository {
  constructor(private readonly db: SqliteDb) {}

  create(input: {
    tenantId: string;
    userId: number;
    subject: string;
    slaDueAt: string;
  }): TicketRow {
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

    this.db
      .prepare(
        `INSERT INTO tickets
          (id, tenant_id, created_by, subject, status, sla_due_at, sla_breached_at, created_at, updated_at)
         VALUES
          (@id, @tenant_id, @created_by, @subject, @status, @sla_due_at, @sla_breached_at, @created_at, @updated_at)`,
      )
      .run(row);

    return row;
  }

  listByTenant(tenantId: string, limit = 100): TicketRow[] {
    return this.db
      .prepare(
        `SELECT * FROM tickets
         WHERE tenant_id = ?
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .all(tenantId, limit) as TicketRow[];
  }

  findForTenant(tenantId: string, ticketId: string): TicketRow | null {
    const row = this.db
      .prepare(`SELECT * FROM tickets WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, ticketId) as TicketRow | undefined;

    return row ?? null;
  }

  updateStatus(
    ticketId: string,
    status: TicketStatus,
    slaBreachedAt: string | null,
  ): TicketRow {
    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE tickets
         SET status = ?, sla_breached_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(status, slaBreachedAt, updatedAt, ticketId);

    const row = this.db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId) as TicketRow;
    return row;
  }
}
