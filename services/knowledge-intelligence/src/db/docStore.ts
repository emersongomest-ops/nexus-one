import type { KnowledgeBackend, KnowledgeDoc, KnowledgeHit } from './types.js';

export type KnowledgeDocStore = {
  readonly backend: KnowledgeBackend;
  create(input: {
    tenantId: string;
    title: string;
    body: string;
  }): Promise<KnowledgeDoc>;
  search(tenantId: string, query: string, limit?: number): Promise<KnowledgeHit[]>;
  clearForTests?(): Promise<void>;
  close(): Promise<void>;
};
