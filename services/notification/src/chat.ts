import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

export type ChatMessageRow = {
  id: string;
  tenant_id: string;
  from_user_id: string;
  to_user_id: string;
  body: string;
  outbox_id: string | null;
  created_at: number;
  read_at: number | null;
  batch_id: string | null;
  audience: string | null;
};

export type ChatInboxRow = {
  peer_user_id: string;
  last_body: string;
  last_at: number;
  unread: number;
};

export type PresenceStatus = 'available' | 'busy' | 'away' | 'unavailable';

export type PreferredPresence = 'available' | 'busy' | 'away' | 'unavailable';

export type PresenceRow = {
  user_id: string;
  tenant_id: string;
  status: PresenceStatus;
  last_seen_at: number;
  last_activity_at: number;
  manual_busy: number;
  preferred_status: string | null;
};

const AWAY_MS = 10 * 60 * 1000;
const OFFLINE_MS = 90 * 1000;

export class ChatStore {
  constructor(private readonly db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        from_user_id TEXT NOT NULL,
        to_user_id TEXT NOT NULL,
        body TEXT NOT NULL,
        outbox_id TEXT,
        created_at INTEGER NOT NULL,
        read_at INTEGER,
        batch_id TEXT,
        audience TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_chat_peer
        ON chat_messages(tenant_id, from_user_id, to_user_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_chat_unread
        ON chat_messages(to_user_id, read_at, created_at);
      CREATE TABLE IF NOT EXISTS presence (
        user_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        status TEXT NOT NULL,
        last_seen_at INTEGER NOT NULL,
        last_activity_at INTEGER NOT NULL,
        manual_busy INTEGER NOT NULL DEFAULT 0,
        preferred_status TEXT,
        PRIMARY KEY (user_id, tenant_id)
      );
    `);
    this.ensureColumn('chat_messages', 'read_at', 'INTEGER');
    this.ensureColumn('chat_messages', 'batch_id', 'TEXT');
    this.ensureColumn('chat_messages', 'audience', 'TEXT');
    this.ensureColumn('presence', 'preferred_status', 'TEXT');
  }

  private ensureColumn(table: string, column: string, type: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
      name: string;
    }>;
    if (cols.some((c) => c.name === column)) return;
    this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }

  insert(input: {
    tenantId: string;
    fromUserId: string;
    toUserId: string;
    body: string;
    outboxId: string | null;
    batchId?: string | null;
    audience?: string | null;
  }): ChatMessageRow {
    const row: ChatMessageRow = {
      id: randomUUID(),
      tenant_id: input.tenantId,
      from_user_id: input.fromUserId,
      to_user_id: input.toUserId,
      body: input.body,
      outbox_id: input.outboxId,
      created_at: Date.now(),
      read_at: null,
      batch_id: input.batchId ?? null,
      audience: input.audience ?? null,
    };
    this.db
      .prepare(
        `INSERT INTO chat_messages
        (id, tenant_id, from_user_id, to_user_id, body, outbox_id, created_at, read_at, batch_id, audience)
        VALUES (@id, @tenant_id, @from_user_id, @to_user_id, @body, @outbox_id, @created_at, @read_at, @batch_id, @audience)`,
      )
      .run(row);
    return row;
  }

  listThread(input: {
    tenantId: string;
    userId: string;
    peerUserId: string;
    limit?: number;
  }): ChatMessageRow[] {
    const limit = Math.min(100, Math.max(1, input.limit ?? 50));
    return this.db
      .prepare(
        `SELECT * FROM chat_messages
         WHERE (
             (tenant_id = ? AND from_user_id = ? AND to_user_id = ?)
             OR (tenant_id = ? AND from_user_id = ? AND to_user_id = ?)
             OR (audience LIKE 'system%' AND (
               (from_user_id = ? AND to_user_id = ?)
               OR (from_user_id = ? AND to_user_id = ?)
             ))
           )
         ORDER BY created_at ASC
         LIMIT ?`,
      )
      .all(
        input.tenantId,
        input.userId,
        input.peerUserId,
        input.tenantId,
        input.peerUserId,
        input.userId,
        input.userId,
        input.peerUserId,
        input.peerUserId,
        input.userId,
        limit,
      ) as ChatMessageRow[];
  }

  markThreadRead(input: {
    userId: string;
    peerUserId: string;
    tenantId: string;
  }): number {
    const result = this.db
      .prepare(
        `UPDATE chat_messages
         SET read_at = ?
         WHERE tenant_id = ?
           AND to_user_id = ?
           AND from_user_id = ?
           AND read_at IS NULL`,
      )
      .run(Date.now(), input.tenantId, input.userId, input.peerUserId);
    return result.changes;
  }

  /** O(P + P·1) peers capped at 40 — index tenant+users. */
  inbox(userId: string, tenantId: string): ChatInboxRow[] {
    const peers = this.db
      .prepare(
        `SELECT peer_user_id, MAX(created_at) AS last_at FROM (
           SELECT CASE WHEN from_user_id = ? THEN to_user_id ELSE from_user_id END AS peer_user_id,
                  created_at
           FROM chat_messages
           WHERE tenant_id = ?
             AND (from_user_id = ? OR to_user_id = ?)
         )
         GROUP BY peer_user_id
         ORDER BY last_at DESC
         LIMIT 40`,
      )
      .all(userId, tenantId, userId, userId) as Array<{
      peer_user_id: string;
      last_at: number;
    }>;

    return peers.map((p) => {
      const last = this.db
        .prepare(
          `SELECT body FROM chat_messages
           WHERE tenant_id = ?
             AND ((from_user_id = ? AND to_user_id = ?)
              OR (from_user_id = ? AND to_user_id = ?))
           ORDER BY created_at DESC LIMIT 1`,
        )
        .get(tenantId, userId, p.peer_user_id, p.peer_user_id, userId) as
        | { body: string }
        | undefined;
      const unreadRow = this.db
        .prepare(
          `SELECT COUNT(*) AS c FROM chat_messages
           WHERE tenant_id = ?
             AND to_user_id = ? AND from_user_id = ? AND read_at IS NULL`,
        )
        .get(tenantId, userId, p.peer_user_id) as { c: number };
      return {
        peer_user_id: p.peer_user_id,
        last_body: last?.body ?? '',
        last_at: p.last_at,
        unread: Number(unreadRow?.c ?? 0),
      };
    });
  }

  unreadConversationCount(userId: string, tenantId: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(DISTINCT from_user_id) AS c
         FROM chat_messages
         WHERE tenant_id = ? AND to_user_id = ? AND read_at IS NULL`,
      )
      .get(tenantId, userId) as { c: number };
    return Number(row?.c ?? 0);
  }

  private resolvePreferred(
    existing: PresenceRow | undefined,
    input: { preferredStatus?: PreferredPresence | null; manualBusy?: boolean },
  ): PreferredPresence {
    if (
      input.preferredStatus === 'available' ||
      input.preferredStatus === 'busy' ||
      input.preferredStatus === 'away' ||
      input.preferredStatus === 'unavailable'
    ) {
      return input.preferredStatus;
    }
    if (input.manualBusy === true) return 'busy';
    if (input.manualBusy === false) return 'available';
    const prev = existing?.preferred_status;
    if (
      prev === 'available' ||
      prev === 'busy' ||
      prev === 'away' ||
      prev === 'unavailable'
    ) {
      return prev;
    }
    return existing?.manual_busy ? 'busy' : 'available';
  }

  heartbeat(input: {
    userId: string;
    tenantId: string;
    activity: boolean;
    manualBusy?: boolean;
    preferredStatus?: PreferredPresence | null;
  }): PresenceRow {
    const now = Date.now();
    const existing = this.db
      .prepare(`SELECT * FROM presence WHERE user_id = ? AND tenant_id = ?`)
      .get(input.userId, input.tenantId) as PresenceRow | undefined;

    const preferred = this.resolvePreferred(existing, input);
    const lastActivity = input.activity
      ? now
      : (existing?.last_activity_at ?? now);

    let status: PresenceStatus = 'available';
    if (preferred === 'unavailable') status = 'unavailable';
    else if (preferred === 'busy') status = 'busy';
    else if (preferred === 'away') status = 'away';
    else if (now - lastActivity >= AWAY_MS) status = 'away';

    const row: PresenceRow = {
      user_id: input.userId,
      tenant_id: input.tenantId,
      status,
      last_seen_at: now,
      last_activity_at: lastActivity,
      manual_busy: preferred === 'busy' ? 1 : 0,
      preferred_status: preferred,
    };
    this.db
      .prepare(
        `INSERT INTO presence (user_id, tenant_id, status, last_seen_at, last_activity_at, manual_busy, preferred_status)
         VALUES (@user_id, @tenant_id, @status, @last_seen_at, @last_activity_at, @manual_busy, @preferred_status)
         ON CONFLICT(user_id, tenant_id) DO UPDATE SET
           status = excluded.status,
           last_seen_at = excluded.last_seen_at,
           last_activity_at = excluded.last_activity_at,
           manual_busy = excluded.manual_busy,
           preferred_status = excluded.preferred_status`,
      )
      .run(row);
    return row;
  }

  effectivePresence(userId: string, tenantId?: string): {
    user_id: string;
    status: PresenceStatus;
    last_seen_at: number | null;
  } {
    const row = tenantId
      ? (this.db
          .prepare(`SELECT * FROM presence WHERE user_id = ? AND tenant_id = ?`)
          .get(userId, tenantId) as PresenceRow | undefined)
      : (this.db
          .prepare(
            `SELECT * FROM presence WHERE user_id = ? ORDER BY last_seen_at DESC LIMIT 1`,
          )
          .get(userId) as PresenceRow | undefined);

    if (!row) {
      return { user_id: userId, status: 'unavailable', last_seen_at: null };
    }
    const now = Date.now();
    const preferred =
      row.preferred_status === 'available' ||
      row.preferred_status === 'busy' ||
      row.preferred_status === 'away' ||
      row.preferred_status === 'unavailable'
        ? row.preferred_status
        : row.manual_busy
          ? 'busy'
          : 'available';

    // Aparecer offline (manual) ou sem heartbeat recente.
    if (preferred === 'unavailable' || now - row.last_seen_at >= OFFLINE_MS) {
      return { user_id: userId, status: 'unavailable', last_seen_at: row.last_seen_at };
    }
    if (preferred === 'busy') {
      return { user_id: userId, status: 'busy', last_seen_at: row.last_seen_at };
    }
    if (preferred === 'away') {
      return { user_id: userId, status: 'away', last_seen_at: row.last_seen_at };
    }
    if (now - row.last_activity_at >= AWAY_MS) {
      return { user_id: userId, status: 'away', last_seen_at: row.last_seen_at };
    }
    return { user_id: userId, status: 'available', last_seen_at: row.last_seen_at };
  }

  listPresence(userIds: string[], tenantId: string): Array<{
    user_id: string;
    status: PresenceStatus;
    last_seen_at: number | null;
  }> {
    return userIds.map((id) => {
      const local = this.effectivePresence(id, tenantId);
      if (local.status !== 'unavailable') return local;
      // Peers from other tenants (platform directory) — fall back to any heartbeat.
      return this.effectivePresence(id);
    });
  }

  /** DSAR erase — drop DMs involving subject + presence rows (ADR-NX-029). */
  eraseSubject(userId: string): {
    messages_deleted: number;
    presence_deleted: number;
  } {
    const messages = this.db
      .prepare(
        `DELETE FROM chat_messages
         WHERE from_user_id = ? OR to_user_id = ?`,
      )
      .run(userId, userId);
    const presence = this.db
      .prepare(`DELETE FROM presence WHERE user_id = ?`)
      .run(userId);
    return {
      messages_deleted: Number(messages.changes ?? 0),
      presence_deleted: Number(presence.changes ?? 0),
    };
  }
}
