import type { Citation } from '../agent/hybridRetrieve.js';
import type {
  KnowledgeBackend,
  KnowledgeDoc,
  KnowledgeDocSummary,
  KnowledgeHit,
  PublishResult,
} from './types.js';

export type CreateKnowledgeDocInput = {
  tenantId: string;
  title: string;
  body: string;
  approved?: boolean;
  expiresAt?: string | null;
  classification?: import('../agent/classification.js').DataClassification;
  /** Default false — see KnowledgeDoc.visible_to_users. */
  visibleToUsers?: boolean;
};

export type KnowledgeDocStore = {
  readonly backend: KnowledgeBackend;
  /** Publish into agent index (version + chunk). Preferred over raw create. */
  publish(input: CreateKnowledgeDocInput): Promise<PublishResult>;
  /** @deprecated Prefer publish — kept for API compat. */
  create(input: CreateKnowledgeDocInput): Promise<KnowledgeDoc>;
  /** Tenant document catalog (metadata only). Pass onlyVisibleToUsers=true for non-admin
   * viewers so hidden (admin-only) docs never leak into their list. */
  list(tenantId: string, limit?: number, onlyVisibleToUsers?: boolean): Promise<KnowledgeDocSummary[]>;
  search(tenantId: string, query: string, limit?: number): Promise<KnowledgeHit[]>;
  retrieve(
    tenantId: string,
    query: string,
    limit?: number,
  ): Promise<{
    citations: Citation[];
    mode: 'hybrid_stub' | 'hybrid_embed_stub' | 'hybrid_embed_graph_stub';
  }>;
  clearForTests?(): Promise<void>;
  close(): Promise<void>;
};
