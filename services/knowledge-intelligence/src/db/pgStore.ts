import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { chunkText } from '../agent/chunking.js';
import { hybridRetrieveStub, type IndexedChunk } from '../agent/hybridRetrieve.js';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeChunk, KnowledgeDoc } from './types.js';

const DDL = `
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS knowledge_documents_tenant_idx
  ON knowledge_documents (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id TEXT PRIMARY KEY NOT NULL,
  doc_id TEXT NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  title TEXT NOT NULL,
  version INTEGER NOT NULL,
  ordinal INTEGER NOT NULL,
  text TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS knowledge_chunks_tenant_idx
  ON knowledge_chunks (tenant_id, doc_id);
`;

const MIGRATE = `
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
`;

export async function openPgStore(databaseUrl: string): Promise<KnowledgeDocStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);
  await sql.unsafe(MIGRATE);

  async function publish(input: Parameters<KnowledgeDocStore['publish']>[0]) {
    const doc: KnowledgeDoc = {
      id: randomUUID(),
      tenant_id: input.tenantId,
      title: input.title,
      body: input.body,
      approved: input.approved ?? true,
      expires_at: input.expiresAt ?? null,
      created_at: new Date().toISOString(),
      version: 1,
    };
    await sql`
      INSERT INTO knowledge_documents
        (id, tenant_id, title, body, approved, expires_at, created_at, version)
      VALUES
        (${doc.id}, ${doc.tenant_id}, ${doc.title}, ${doc.body},
         ${doc.approved}, ${doc.expires_at}, ${doc.created_at}, ${doc.version})
    `;
    const parts = chunkText(input.body);
    for (const part of parts) {
      const chunkId = randomUUID();
      await sql`
        INSERT INTO knowledge_chunks
          (id, doc_id, tenant_id, title, version, ordinal, text, approved, expires_at)
        VALUES
          (${chunkId}, ${doc.id}, ${doc.tenant_id}, ${doc.title}, ${doc.version},
           ${part.ordinal}, ${part.text}, ${doc.approved}, ${doc.expires_at})
      `;
    }
    return { doc, chunk_count: parts.length };
  }

  return {
    backend: 'postgres',
    publish,
    async create(input) {
      const { doc } = await publish(input);
      return doc;
    },
    async search(tenantId, query, limit = 20) {
      const { citations } = await this.retrieve(tenantId, query, limit);
      return citations.map((c) => ({
        id: c.doc_id,
        title: c.title,
        excerpt: c.excerpt,
      }));
    },
    async retrieve(tenantId, query, limit = 8) {
      const rows = await sql<KnowledgeChunk[]>`
        SELECT id, doc_id, tenant_id, title, version, ordinal, text, approved, expires_at
        FROM knowledge_chunks
        WHERE tenant_id = ${tenantId}
      `;
      const indexed: IndexedChunk[] = rows.map((c) => ({
        chunk_id: c.id,
        doc_id: c.doc_id,
        title: c.title,
        version: c.version,
        text: c.text,
        tenant_id: c.tenant_id,
        approved: c.approved,
        expires_at: c.expires_at,
      }));
      return {
        citations: hybridRetrieveStub(indexed, query, limit),
        mode: 'hybrid_stub' as const,
      };
    },
    async clearForTests() {
      await sql`DELETE FROM knowledge_chunks`;
      await sql`DELETE FROM knowledge_documents`;
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}
