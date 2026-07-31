export type KnowledgeDoc = {
  id: string;
  tenant_id: string;
  title: string;
  body: string;
  created_at: string;
};

export type KnowledgeHit = {
  id: string;
  title: string;
  excerpt: string;
};

export type KnowledgeBackend = 'memory' | 'postgres';
