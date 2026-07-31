import { randomUUID } from 'node:crypto';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeDoc } from './types.js';

export function openMemoryStore(): KnowledgeDocStore {
  const docs = new Map<string, KnowledgeDoc>();

  return {
    backend: 'memory',
    async create(input) {
      const doc: KnowledgeDoc = {
        id: randomUUID(),
        tenant_id: input.tenantId,
        title: input.title,
        body: input.body,
        created_at: new Date().toISOString(),
      };
      docs.set(doc.id, doc);
      return doc;
    },
    async search(tenantId, query, limit = 20) {
      const q = query.toLowerCase();
      return [...docs.values()]
        .filter((d) => d.tenant_id === tenantId)
        .filter(
          (d) =>
            d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q),
        )
        .slice(0, limit)
        .map((d) => ({
          id: d.id,
          title: d.title,
          excerpt: d.body.slice(0, 160),
        }));
    },
    async clearForTests() {
      docs.clear();
    },
    async close() {
      docs.clear();
    },
  };
}
