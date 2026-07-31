import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeDoc } from './types.js';

const DDL = `
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS knowledge_documents_tenant_idx
  ON knowledge_documents (tenant_id, created_at DESC);
`;

const MIGRATE = `
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
`;

export async function openPgStore(databaseUrl: string): Promise<KnowledgeDocStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);
  await sql.unsafe(MIGRATE);

  return {
    backend: 'postgres',
    async create(input) {
      const doc: KnowledgeDoc = {
        id: randomUUID(),
        tenant_id: input.tenantId,
        title: input.title,
        body: input.body,
        approved: input.approved ?? true,
        expires_at: input.expiresAt ?? null,
        created_at: new Date().toISOString(),
      };
      await sql`
        INSERT INTO knowledge_documents
          (id, tenant_id, title, body, approved, expires_at, created_at)
        VALUES
          (${doc.id}, ${doc.tenant_id}, ${doc.title}, ${doc.body},
           ${doc.approved}, ${doc.expires_at}, ${doc.created_at})
      `;
      return doc;
    },
    async search(tenantId, query, limit = 20) {
      const q = `%${query.toLowerCase()}%`;
      const now = new Date().toISOString();
      const rows = await sql<KnowledgeDoc[]>`
        SELECT id, tenant_id, title, body, approved, expires_at, created_at
        FROM knowledge_documents
        WHERE tenant_id = ${tenantId}
          AND approved = TRUE
          AND (expires_at IS NULL OR expires_at > ${now})
          AND (LOWER(title) LIKE ${q} OR LOWER(body) LIKE ${q})
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
      return rows.map((d) => ({
        id: d.id,
        title: d.title,
        excerpt: d.body.slice(0, 160),
      }));
    },
    async clearForTests() {
      await sql`DELETE FROM knowledge_documents`;
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}
