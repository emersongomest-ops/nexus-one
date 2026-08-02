import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

export type ConversationRole = 'user' | 'assistant';

export type ConversationRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  prompt_id: string;
  title_manual: number;
  created_at: number;
  updated_at: number;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  role: ConversationRole;
  content: string;
  created_at: number;
};

export type ConversationSummary = {
  id: string;
  title: string;
  prompt_id: string;
  title_manual: boolean;
  created_at: number;
  updated_at: number;
  preview: string | null;
  message_count: number;
};

export type ConversationDetail = ConversationSummary & {
  messages: Array<{
    id: string;
    role: ConversationRole;
    content: string;
    created_at: number;
  }>;
};

const MAX_HISTORY = 40;

/** ChatGPT-like: first sentence / line, word-bounded truncate. */
export function titleFromPrompt(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentence = clean.split(/(?<=[.!?])\s+/)[0] ?? clean;
  const line = sentence.split(/\n/)[0]?.trim() || sentence;
  const max = 56;
  if (line.length <= max) return line.replace(/[.!?]+$/, '') || line;
  const slice = line.slice(0, max);
  const cut = slice.lastIndexOf(' ');
  const base = (cut > 24 ? slice.slice(0, cut) : slice).trim();
  return `${base}…`;
}

type ConversationListRow = ConversationRow & {
  preview: string | null;
  message_count: number;
};

export class ConversationStore {
  private readonly db: Database.Database;

  constructor(databasePath: string) {
    mkdirSync(dirname(databasePath), { recursive: true });
    this.db = new Database(databasePath);
    this.db.pragma('foreign_keys = ON');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        prompt_id TEXT NOT NULL,
        title_manual INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_conv_owner_updated
        ON conversations(tenant_id, user_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS conversation_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_conv_msg_order
        ON conversation_messages(conversation_id, created_at);
    `);
  }

  close(): void {
    this.db.close();
  }

  create(input: {
    id?: string;
    tenantId: string;
    userId: string;
    title?: string;
    promptId?: string;
    titleManual?: boolean;
  }): ConversationRow {
    const now = Date.now();
    const row: ConversationRow = {
      id: input.id?.trim() || randomUUID(),
      tenant_id: input.tenantId,
      user_id: input.userId,
      title: (input.title ?? '').trim(),
      prompt_id: input.promptId?.trim() || 'nx.generic.assist',
      title_manual: input.titleManual ? 1 : 0,
      created_at: now,
      updated_at: now,
    };
    this.db
      .prepare(
        `INSERT INTO conversations
        (id, tenant_id, user_id, title, prompt_id, title_manual, created_at, updated_at)
        VALUES (@id, @tenant_id, @user_id, @title, @prompt_id, @title_manual, @created_at, @updated_at)`,
      )
      .run(row);
    return row;
  }

  getOwned(input: {
    id: string;
    tenantId: string;
    userId: string;
  }): ConversationRow | null {
    return (
      (this.db
        .prepare(
          `SELECT * FROM conversations
           WHERE id = ? AND tenant_id = ? AND user_id = ?`,
        )
        .get(input.id, input.tenantId, input.userId) as
        | ConversationRow
        | undefined) ?? null
    );
  }

  exists(id: string): boolean {
    return Boolean(
      this.db.prepare(`SELECT 1 AS ok FROM conversations WHERE id = ?`).get(id),
    );
  }

  ensureOwned(input: {
    id?: string;
    tenantId: string;
    userId: string;
    promptId?: string;
  }): ConversationRow | 'forbidden' {
    if (input.id) {
      const existing = this.getOwned({
        id: input.id,
        tenantId: input.tenantId,
        userId: input.userId,
      });
      if (existing) return existing;
      if (this.exists(input.id)) return 'forbidden';
      return this.create({
        id: input.id,
        tenantId: input.tenantId,
        userId: input.userId,
        promptId: input.promptId,
      });
    }
    return this.create({
      tenantId: input.tenantId,
      userId: input.userId,
      promptId: input.promptId,
    });
  }

  list(input: {
    tenantId: string;
    userId: string;
    includeMessages?: boolean;
  }): ConversationSummary[] | ConversationDetail[] {
    const rows = this.db
      .prepare(
        `SELECT c.*,
          (SELECT m.content FROM conversation_messages m
            WHERE m.conversation_id = c.id
            ORDER BY m.created_at DESC LIMIT 1) AS preview,
          (SELECT COUNT(*) FROM conversation_messages m
            WHERE m.conversation_id = c.id) AS message_count
         FROM conversations c
         WHERE c.tenant_id = ? AND c.user_id = ?
         ORDER BY c.updated_at DESC`,
      )
      .all(input.tenantId, input.userId) as ConversationListRow[];

    const messagesByConv = new Map<
      string,
      Array<{
        id: string;
        role: ConversationRole;
        content: string;
        created_at: number;
      }>
    >();
    if (input.includeMessages && rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const placeholders = ids.map(() => '?').join(',');
      const msgRows = this.db
        .prepare(
          `SELECT * FROM conversation_messages
           WHERE conversation_id IN (${placeholders})
           ORDER BY created_at ASC`,
        )
        .all(...ids) as MessageRow[];
      for (const m of msgRows) {
        const bucket = messagesByConv.get(m.conversation_id) ?? [];
        bucket.push({
          id: m.id,
          role: m.role,
          content: m.content,
          created_at: m.created_at,
        });
        if (bucket.length > MAX_HISTORY) bucket.shift();
        messagesByConv.set(m.conversation_id, bucket);
      }
    }

    return rows.map((row) => {
      const summary = this.rowToSummary(row);
      if (!input.includeMessages) return summary;
      return { ...summary, messages: messagesByConv.get(row.id) ?? [] };
    });
  }

  getDetail(input: {
    id: string;
    tenantId: string;
    userId: string;
  }): ConversationDetail | null {
    const row = this.db
      .prepare(
        `SELECT c.*,
          (SELECT m.content FROM conversation_messages m
            WHERE m.conversation_id = c.id
            ORDER BY m.created_at DESC LIMIT 1) AS preview,
          (SELECT COUNT(*) FROM conversation_messages m
            WHERE m.conversation_id = c.id) AS message_count
         FROM conversations c
         WHERE c.id = ? AND c.tenant_id = ? AND c.user_id = ?`,
      )
      .get(input.id, input.tenantId, input.userId) as
      | ConversationListRow
      | undefined;
    if (!row) return null;
    return {
      ...this.rowToSummary(row),
      messages: this.listMessages(row.id),
    };
  }

  rename(input: {
    id: string;
    tenantId: string;
    userId: string;
    title: string;
  }): ConversationRow | null {
    const owned = this.getOwned(input);
    if (!owned) return null;
    const title = input.title.replace(/\s+/g, ' ').trim();
    const updated_at = Date.now();
    this.db
      .prepare(
        `UPDATE conversations
         SET title = ?, title_manual = 1, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND user_id = ?`,
      )
      .run(title, updated_at, input.id, input.tenantId, input.userId);
    return this.getOwned(input);
  }

  setPromptId(input: {
    id: string;
    tenantId: string;
    userId: string;
    promptId: string;
  }): ConversationRow | null {
    const owned = this.getOwned(input);
    if (!owned) return null;
    const updated_at = Date.now();
    this.db
      .prepare(
        `UPDATE conversations
         SET prompt_id = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND user_id = ?`,
      )
      .run(input.promptId, updated_at, input.id, input.tenantId, input.userId);
    return this.getOwned(input);
  }

  delete(input: {
    id: string;
    tenantId: string;
    userId: string;
  }): boolean {
    const result = this.db
      .prepare(
        `DELETE FROM conversations
         WHERE id = ? AND tenant_id = ? AND user_id = ?`,
      )
      .run(input.id, input.tenantId, input.userId);
    return result.changes > 0;
  }

  /** DSAR erase — delete all conversations owned by user (CASCADE messages). */
  eraseSubject(userId: string): { conversations_deleted: number } {
    const result = this.db
      .prepare(`DELETE FROM conversations WHERE user_id = ?`)
      .run(userId);
    return { conversations_deleted: Number(result.changes ?? 0) };
  }

  /** Last N messages in chronological order. O(limit), not O(all). */
  listMessages(conversationId: string, limit = MAX_HISTORY): MessageRow[] {
    return this.db
      .prepare(
        `SELECT * FROM (
           SELECT * FROM conversation_messages
           WHERE conversation_id = ?
           ORDER BY created_at DESC
           LIMIT ?
         ) AS recent
         ORDER BY created_at ASC`,
      )
      .all(conversationId, limit) as MessageRow[];
  }

  appendMessage(input: {
    conversationId: string;
    role: ConversationRole;
    content: string;
    id?: string;
    createdAt?: number;
  }): MessageRow {
    const row: MessageRow = {
      id: input.id?.trim() || randomUUID(),
      conversation_id: input.conversationId,
      role: input.role,
      content: input.content,
      created_at: input.createdAt ?? Date.now(),
    };
    const insert = this.db.prepare(
      `INSERT INTO conversation_messages
      (id, conversation_id, role, content, created_at)
      VALUES (@id, @conversation_id, @role, @content, @created_at)`,
    );
    const touch = this.db.prepare(
      `UPDATE conversations SET updated_at = ? WHERE id = ?`,
    );
    const run = this.db.transaction(() => {
      insert.run(row);
      touch.run(row.created_at, input.conversationId);
    });
    run();
    return row;
  }

  /** Seed prior turns when store empty (compat / localStorage migrate). */
  seedMessagesIfEmpty(
    conversationId: string,
    messages: Array<{
      id?: string;
      role: ConversationRole;
      content: string;
      created_at?: number;
    }>,
  ): void {
    if (messages.length === 0) return;
    const seed = this.db.transaction(() => {
      const count = (
        this.db
          .prepare(
            `SELECT COUNT(*) AS c FROM conversation_messages WHERE conversation_id = ?`,
          )
          .get(conversationId) as { c: number }
      ).c;
      if (count > 0) return;
      const base = Date.now() - messages.length * 1000;
      const insert = this.db.prepare(
        `INSERT INTO conversation_messages
        (id, conversation_id, role, content, created_at)
        VALUES (@id, @conversation_id, @role, @content, @created_at)`,
      );
      let lastAt = base;
      for (let i = 0; i < messages.length; i++) {
        const m = messages[i]!;
        lastAt = m.created_at ?? base + i * 1000;
        insert.run({
          id: m.id?.trim() || randomUUID(),
          conversation_id: conversationId,
          role: m.role,
          content: m.content,
          created_at: lastAt,
        });
      }
      this.db
        .prepare(`UPDATE conversations SET updated_at = ? WHERE id = ?`)
        .run(lastAt, conversationId);
    });
    seed();
  }

  maybeAutoTitle(input: {
    id: string;
    tenantId: string;
    userId: string;
    firstUserText: string;
  }): void {
    const owned = this.getOwned(input);
    if (!owned || owned.title_manual || owned.title.trim()) return;
    const title = titleFromPrompt(input.firstUserText);
    if (!title) return;
    this.db
      .prepare(
        `UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?`,
      )
      .run(title, Date.now(), input.id);
  }

  /** Current title after auto-title (avoids full getDetail). */
  getTitle(input: {
    id: string;
    tenantId: string;
    userId: string;
  }): string | null {
    const row = this.getOwned(input);
    return row?.title ?? null;
  }

  importConversation(input: {
    tenantId: string;
    userId: string;
    id?: string;
    title?: string;
    promptId?: string;
    titleManual?: boolean;
    messages?: Array<{
      id?: string;
      role: ConversationRole;
      content: string;
      created_at?: number;
    }>;
  }): ConversationDetail | null {
    const existing = input.id
      ? this.getOwned({
          id: input.id,
          tenantId: input.tenantId,
          userId: input.userId,
        })
      : null;
    if (input.id && !existing && this.exists(input.id)) {
      return null;
    }
    const row =
      existing ??
      this.create({
        id: input.id,
        tenantId: input.tenantId,
        userId: input.userId,
        title: input.title,
        promptId: input.promptId,
        titleManual: input.titleManual,
      });
    if (input.messages?.length) {
      this.seedMessagesIfEmpty(row.id, input.messages);
    }
    if (input.title?.trim() && existing && input.titleManual) {
      this.rename({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        title: input.title,
      });
    }
    const detail = this.getDetail({
      id: row.id,
      tenantId: input.tenantId,
      userId: input.userId,
    });
    if (!detail) {
      throw new Error('Import failed to load conversation.');
    }
    return detail;
  }

  private rowToSummary(row: ConversationListRow): ConversationSummary {
    return {
      id: row.id,
      title: row.title,
      prompt_id: row.prompt_id,
      title_manual: Boolean(row.title_manual),
      created_at: row.created_at,
      updated_at: row.updated_at,
      preview: row.preview?.slice(0, 160) ?? null,
      message_count: Number(row.message_count) || 0,
    };
  }
}
