export type KnowledgeDoc = {
  id: string;
  tenant_id: string;
  title: string;
  body: string;
  approved: boolean;
  expires_at: string | null;
  created_at: string;
  /** Document version (publish increments). */
  version: number;
  /** ADR-NX-021 — default internal. */
  classification: import('./../agent/classification.js').DataClassification;
};

export type KnowledgeDocSummary = {
  id: string;
  title: string;
  approved: boolean;
  expires_at: string | null;
  created_at: string;
  version: number;
  classification: import('./../agent/classification.js').DataClassification;
};

export type KnowledgeChunk = {
  id: string;
  doc_id: string;
  tenant_id: string;
  title: string;
  version: number;
  ordinal: number;
  text: string;
  approved: boolean;
  expires_at: string | null;
  classification: import('./../agent/classification.js').DataClassification;
  /** Lab stub vector (embedTextStub); null until publish embeds. */
  embedding: number[] | null;
};

export type KnowledgeHit = {
  id: string;
  title: string;
  excerpt: string;
};

export type KnowledgeBackend = 'memory' | 'postgres';

export type PublishResult = {
  doc: KnowledgeDoc;
  chunk_count: number;
};
