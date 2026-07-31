import type { KnowledgeBackend, KnowledgeDoc, KnowledgeHit } from './types.js';

export type CreateKnowledgeDocInput = {
  tenantId: string;
  title: string;
  body: string;
  approved?: boolean;
  expiresAt?: string | null;
};

export type KnowledgeDocStore = {
  readonly backend: KnowledgeBackend;
  create(input: CreateKnowledgeDocInput): Promise<KnowledgeDoc>;
  search(tenantId: string, query: string, limit?: number): Promise<KnowledgeHit[]>;
  clearForTests?(): Promise<void>;
  close(): Promise<void>;
};
