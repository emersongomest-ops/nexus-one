import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { chunkText } from '../agent/chunking.js';
import { createEmbedder, type EmbedFn } from '../agent/embedder.js';
import {
  applyGraphBoost,
  hybridRetrieveStub,
  type IndexedChunk,
} from '../agent/hybridRetrieve.js';
import { openRelationshipGraph } from '../agent/openGraph.js';
import { padOrTrimVector, toVectorLiteral } from '../agent/pgvector.js';
import type { RelationshipGraph } from '../agent/relationshipGraph.js';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeChunk, KnowledgeDoc } from './types.js';
import { parseDataClassification } from '../agent/classification.js';

const DDL = `
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  classification TEXT NOT NULL DEFAULT 'internal',
  visible_to_users BOOLEAN NOT NULL DEFAULT FALSE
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
  expires_at TIMESTAMPTZ,
  classification TEXT NOT NULL DEFAULT 'internal',
  embedding JSONB
);
CREATE INDEX IF NOT EXISTS knowledge_chunks_tenant_idx
  ON knowledge_chunks (tenant_id, doc_id);
`;

const MIGRATE = `
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS classification TEXT NOT NULL DEFAULT 'internal';
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS visible_to_users BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS embedding JSONB;
ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS classification TEXT NOT NULL DEFAULT 'internal';
`;

type ChunkRow = Omit<KnowledgeChunk, 'embedding'> & {
  embedding: number[] | string | null;
};

function parseEmbedding(raw: ChunkRow['embedding']): number[] | null {
  if (raw == null) return null;
  if (Array.isArray(raw)) return raw.map(Number);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? parsed.map(Number) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function openPgStore(
  databaseUrl: string,
  options?: {
    graph?: RelationshipGraph;
    embed?: EmbedFn;
    vectorDims?: number;
    requirePgvector?: boolean;
  },
): Promise<KnowledgeDocStore> {
  const sql = postgres(databaseUrl, { max: 10 });
  await sql.unsafe(DDL);
  await sql.unsafe(MIGRATE);
  const dims = Math.max(8, options?.vectorDims ?? 64);
  let pgvector = false;
  try {
    await sql.unsafe('CREATE EXTENSION IF NOT EXISTS vector');
    await sql.unsafe(
      `ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS embedding_vec vector(${dims})`,
    );
    pgvector = true;
  } catch (err) {
    if (options?.requirePgvector) {
      throw new Error(
        `PGVECTOR_REQUIRED: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    pgvector = false;
  }

  const graph = options?.graph ?? openRelationshipGraph();
  const embed = options?.embed ?? createEmbedder({ apiKey: null, dimensions: dims });

  async function publish(input: Parameters<KnowledgeDocStore['publish']>[0]) {
    const classification = parseDataClassification(input.classification);
    const doc: KnowledgeDoc = {
      id: randomUUID(),
      tenant_id: input.tenantId,
      title: input.title,
      body: input.body,
      approved: input.approved ?? true,
      expires_at: input.expiresAt ?? null,
      created_at: new Date().toISOString(),
      version: 1,
      classification,
      visible_to_users: input.visibleToUsers ?? false,
    };
    await sql`
      INSERT INTO knowledge_documents
        (id, tenant_id, title, body, approved, expires_at, created_at, version, classification, visible_to_users)
      VALUES
        (${doc.id}, ${doc.tenant_id}, ${doc.title}, ${doc.body},
         ${doc.approved}, ${doc.expires_at}, ${doc.created_at}, ${doc.version}, ${doc.classification},
         ${doc.visible_to_users})
    `;
    const parts = chunkText(input.body);
    const indexedChunks: Array<{ chunkId: string; text: string }> = [];
    for (const part of parts) {
      const chunkId = randomUUID();
      const { vector } = await embed(`${doc.title} ${part.text}`);
      const embedding = padOrTrimVector(vector, dims);
      await sql`
        INSERT INTO knowledge_chunks
          (id, doc_id, tenant_id, title, version, ordinal, text, approved, expires_at, classification, embedding)
        VALUES
          (${chunkId}, ${doc.id}, ${doc.tenant_id}, ${doc.title}, ${doc.version},
           ${part.ordinal}, ${part.text}, ${doc.approved}, ${doc.expires_at}, ${doc.classification},
           ${sql.json(embedding)})
      `;
      if (pgvector) {
        const lit = toVectorLiteral(embedding);
        await sql.unsafe(
          `UPDATE knowledge_chunks SET embedding_vec = '${lit}'::vector WHERE id = '${chunkId}'`,
        );
      }
      indexedChunks.push({ chunkId, text: part.text });
    }
    await graph.indexPublish({
      tenantId: doc.tenant_id,
      docId: doc.id,
      title: doc.title,
      chunks: indexedChunks,
    });
    return { doc, chunk_count: parts.length };
  }

  return {
    backend: 'postgres',
    publish,
    async create(input) {
      const { doc } = await publish(input);
      return doc;
    },
    async list(tenantId, limit = 50, onlyVisibleToUsers = false) {
      const capped = Math.max(1, Math.min(100, limit));
      const rows = await sql<
        Array<{
          id: string;
          title: string;
          approved: boolean;
          expires_at: string | null;
          created_at: string;
          version: number;
          classification: string;
          visible_to_users: boolean;
        }>
      >`
        SELECT id, title, approved, expires_at, created_at, version, classification, visible_to_users
        FROM knowledge_documents
        WHERE tenant_id = ${tenantId}
        ${onlyVisibleToUsers ? sql`AND visible_to_users = TRUE` : sql``}
        ORDER BY created_at DESC
        LIMIT ${capped}
      `;
      return rows.map((d) => ({
        id: d.id,
        title: d.title,
        approved: Boolean(d.approved),
        expires_at: d.expires_at ? new Date(d.expires_at).toISOString() : null,
        created_at: new Date(d.created_at).toISOString(),
        version: Number(d.version),
        classification: parseDataClassification(d.classification),
        visible_to_users: Boolean(d.visible_to_users),
      }));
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
      const { vector: qVec } = await embed(query);
      const qEmb = padOrTrimVector(qVec, dims);
      let indexed: IndexedChunk[] = [];

      if (pgvector) {
        const lit = toVectorLiteral(qEmb);
        const rows = await sql.unsafe(
          `
          SELECT id, doc_id, tenant_id, title, version, ordinal, text, approved, expires_at, classification, embedding
          FROM knowledge_chunks
          WHERE tenant_id = $1
            AND approved = TRUE
            AND (expires_at IS NULL OR expires_at > NOW())
            AND embedding_vec IS NOT NULL
          ORDER BY embedding_vec <=> '${lit}'::vector
          LIMIT $2
          `,
          [tenantId, Math.min(50, limit * 4)],
        );
        indexed = (rows as ChunkRow[]).map((c) => ({
          chunk_id: c.id,
          doc_id: c.doc_id,
          title: c.title,
          version: c.version,
          text: c.text,
          tenant_id: c.tenant_id,
          approved: c.approved,
          expires_at: c.expires_at,
          classification: parseDataClassification(c.classification),
          embedding: parseEmbedding(c.embedding) ?? qEmb,
        }));
      } else {
        const rows = await sql<ChunkRow[]>`
          SELECT id, doc_id, tenant_id, title, version, ordinal, text, approved, expires_at, classification, embedding
          FROM knowledge_chunks
          WHERE tenant_id = ${tenantId}
        `;
        indexed = rows.map((c) => ({
          chunk_id: c.id,
          doc_id: c.doc_id,
          title: c.title,
          version: c.version,
          text: c.text,
          tenant_id: c.tenant_id,
          approved: c.approved,
          expires_at: c.expires_at,
          classification: parseDataClassification(c.classification),
          embedding: parseEmbedding(c.embedding) ?? undefined,
        }));
      }

      const hasEmbed = indexed.some((c) => c.embedding && c.embedding.length > 0);
      const base = hybridRetrieveStub(
        indexed,
        query,
        Math.min(50, limit * 4),
        hasEmbed ? qEmb : undefined,
      );
      const boosts = await graph.chunkBoosts(tenantId, query);
      const citations = applyGraphBoost(base, boosts).slice(0, Math.max(1, Math.min(50, limit)));
      let mode: 'hybrid_stub' | 'hybrid_embed_stub' | 'hybrid_embed_graph_stub' = 'hybrid_stub';
      if (hasEmbed && boosts.size > 0) mode = 'hybrid_embed_graph_stub';
      else if (hasEmbed) mode = 'hybrid_embed_stub';
      else if (boosts.size > 0) mode = 'hybrid_embed_graph_stub';
      return { citations, mode };
    },
    async clearForTests() {
      await sql`DELETE FROM knowledge_chunks`;
      await sql`DELETE FROM knowledge_documents`;
      await graph.clear();
    },
    async close() {
      await graph.close();
      await sql.end({ timeout: 5 });
    },
  };
}
