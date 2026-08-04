import { randomUUID } from 'node:crypto';
import { chunkText } from '../agent/chunking.js';
import { createEmbedder, type EmbedFn } from '../agent/embedder.js';
import {
  applyGraphBoost,
  hybridRetrieveStub,
  type IndexedChunk,
} from '../agent/hybridRetrieve.js';
import { openRelationshipGraph } from '../agent/openGraph.js';
import type { RelationshipGraph } from '../agent/relationshipGraph.js';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeChunk, KnowledgeDoc } from './types.js';
import { parseDataClassification } from '../agent/classification.js';

export function openMemoryStore(options?: {
  graph?: RelationshipGraph;
  embed?: EmbedFn;
}): KnowledgeDocStore {
  const docs = new Map<string, KnowledgeDoc>();
  const chunks = new Map<string, KnowledgeChunk>();
  const graph = options?.graph ?? openRelationshipGraph();
  const embed = options?.embed ?? createEmbedder({ apiKey: null });

  async function publish(input: Parameters<KnowledgeDocStore['publish']>[0]) {
    const id = randomUUID();
    const version = 1;
    const classification = parseDataClassification(input.classification);
    const doc: KnowledgeDoc = {
      id,
      tenant_id: input.tenantId,
      title: input.title,
      body: input.body,
      approved: input.approved ?? true,
      expires_at: input.expiresAt ?? null,
      created_at: new Date().toISOString(),
      version,
      classification,
      visible_to_users: input.visibleToUsers ?? false,
    };
    docs.set(doc.id, doc);

    const parts = chunkText(input.body);
    const indexedChunks: Array<{ chunkId: string; text: string }> = [];
    for (const part of parts) {
      const { vector } = await embed(`${doc.title} ${part.text}`);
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
        classification: doc.classification,
        embedding: vector,
      };
      chunks.set(chunk.id, chunk);
      indexedChunks.push({ chunkId: chunk.id, text: chunk.text });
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
    backend: 'memory',
    publish,
    async create(input) {
      const { doc } = await publish(input);
      return doc;
    },
    async list(tenantId, limit = 50, onlyVisibleToUsers = false) {
      const capped = Math.max(1, Math.min(100, limit));
      return [...docs.values()]
        .filter((d) => d.tenant_id === tenantId && (!onlyVisibleToUsers || d.visible_to_users))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, capped)
        .map((d) => ({
          id: d.id,
          title: d.title,
          approved: d.approved,
          expires_at: d.expires_at,
          created_at: d.created_at,
          version: d.version,
          classification: d.classification,
          visible_to_users: d.visible_to_users,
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
          classification: c.classification,
          embedding: c.embedding ?? undefined,
        }));
      const hasEmbed = indexed.some((c) => c.embedding && c.embedding.length > 0);
      const qEmb = hasEmbed ? (await embed(query)).vector : undefined;
      const base = hybridRetrieveStub(indexed, query, Math.min(50, limit * 4), qEmb);
      const boosts = await graph.chunkBoosts(tenantId, query);
      const citations = applyGraphBoost(base, boosts).slice(0, Math.max(1, Math.min(50, limit)));
      let mode: 'hybrid_stub' | 'hybrid_embed_stub' | 'hybrid_embed_graph_stub' = 'hybrid_stub';
      if (hasEmbed && boosts.size > 0) mode = 'hybrid_embed_graph_stub';
      else if (hasEmbed) mode = 'hybrid_embed_stub';
      else if (boosts.size > 0) mode = 'hybrid_embed_graph_stub';
      return { citations, mode };
    },
    async clearForTests() {
      docs.clear();
      chunks.clear();
      await graph.clear();
    },
    async close() {
      docs.clear();
      chunks.clear();
      await graph.close();
    },
  };
}
