import { randomUUID } from 'node:crypto';
import { chunkText } from '../agent/chunking.js';
import { embedTextStub } from '../agent/embeddings.js';
import { hybridRetrieveStub, type IndexedChunk } from '../agent/hybridRetrieve.js';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeChunk, KnowledgeDoc } from './types.js';

export function openMemoryStore(): KnowledgeDocStore {
  const docs = new Map<string, KnowledgeDoc>();
  const chunks = new Map<string, KnowledgeChunk>();

  async function publish(input: Parameters<KnowledgeDocStore['publish']>[0]) {
    const id = randomUUID();
    const version = 1;
    const doc: KnowledgeDoc = {
      id,
      tenant_id: input.tenantId,
      title: input.title,
      body: input.body,
      approved: input.approved ?? true,
      expires_at: input.expiresAt ?? null,
      created_at: new Date().toISOString(),
      version,
    };
    docs.set(doc.id, doc);

    const parts = chunkText(input.body);
    for (const part of parts) {
      const chunk: KnowledgeChunk = {
        id: randomUUID(),
        doc_id: doc.id,
        tenant_id: doc.tenant_id,
        title: doc.title,
        version: doc.version,
        ordinal: part.ordinal,
        text: part.text,
        approved: doc.approved,
        expires_at: doc.expires_at,
        embedding: embedTextStub(`${doc.title} ${part.text}`),
      };
      chunks.set(chunk.id, chunk);
    }
    return { doc, chunk_count: parts.length };
  }

  return {
    backend: 'memory',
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
      const indexed: IndexedChunk[] = [...chunks.values()]
        .filter((c) => c.tenant_id === tenantId)
        .map((c) => ({
          chunk_id: c.id,
          doc_id: c.doc_id,
          title: c.title,
          version: c.version,
          text: c.text,
          tenant_id: c.tenant_id,
          approved: c.approved,
          expires_at: c.expires_at,
          embedding: c.embedding ?? undefined,
        }));
      const hasEmbed = indexed.some((c) => c.embedding && c.embedding.length > 0);
      const qEmb = hasEmbed ? embedTextStub(query) : undefined;
      return {
        citations: hybridRetrieveStub(indexed, query, limit, qEmb),
        mode: (hasEmbed ? 'hybrid_embed_stub' : 'hybrid_stub') as
          | 'hybrid_embed_stub'
          | 'hybrid_stub',
      };
    },
    async clearForTests() {
      docs.clear();
      chunks.clear();
    },
    async close() {
      docs.clear();
      chunks.clear();
    },
  };
}
