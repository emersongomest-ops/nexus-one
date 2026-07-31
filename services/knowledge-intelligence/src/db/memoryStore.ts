import { randomUUID } from 'node:crypto';
import type { KnowledgeDocStore } from './docStore.js';
import type { KnowledgeDoc } from './types.js';

function isSearchable(doc: KnowledgeDoc, now: Date): boolean {
  if (!doc.approved) {
    return false;
  }
  if (doc.expires_at && new Date(doc.expires_at).getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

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
        approved: input.approved ?? true,
        expires_at: input.expiresAt ?? null,
        created_at: new Date().toISOString(),
      };
      docs.set(doc.id, doc);
      return doc;
    },
    async search(tenantId, query, limit = 20) {
      const q = query.toLowerCase();
      const now = new Date();
      return [...docs.values()]
        .filter((d) => d.tenant_id === tenantId)
        .filter((d) => isSearchable(d, now))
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
