export type KnowledgeDoc = {
  id: string;
  tenant_id: string;
  title: string;
  body: string;
  approved: boolean;
  expires_at: string | null;
  created_at: string;
};

export type KnowledgeHit = {
  id: string;
  title: string;
  excerpt: string;
};

export type KnowledgeBackend = 'memory' | 'postgres';
