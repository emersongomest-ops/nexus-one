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
};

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
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_chat_peer
        ON chat_messages(tenant_id, from_user_id, to_user_id, created_at);
    `);
  }

  insert(input: {
    tenantId: string;
    fromUserId: string;
    toUserId: string;
    body: string;
    outboxId: string | null;
  }): ChatMessageRow {
    const row: ChatMessageRow = {
      id: randomUUID(),
      tenant_id: input.tenantId,
      from_user_id: input.fromUserId,
      to_user_id: input.toUserId,
      body: input.body,
      outbox_id: input.outboxId,
      created_at: Date.now(),
    };
    this.db
      .prepare(
        `INSERT INTO chat_messages
        (id, tenant_id, from_user_id, to_user_id, body, outbox_id, created_at)
        VALUES (@id, @tenant_id, @from_user_id, @to_user_id, @body, @outbox_id, @created_at)`,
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
         WHERE tenant_id = ?
           AND (
             (from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?)
           )
         ORDER BY created_at ASC
         LIMIT ?`,
      )
      .all(
        input.tenantId,
        input.userId,
        input.peerUserId,
        input.peerUserId,
        input.userId,
        limit,
      ) as ChatMessageRow[];
  }
}
