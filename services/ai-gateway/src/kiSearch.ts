export type KnowledgeCitation = {
  source: string;
  title: string;
  excerpt: string;
  chunk_id?: string;
  doc_id?: string;
  version?: number;
  score?: number;
};

export type KnowledgeSearchResult = {
  citations: KnowledgeCitation[];
  contextPack: string;
};

export type KnowledgeSearchFn = (input: {
  query: string;
  tenantId: string;
  userId: string;
  authorization: string | undefined;
  correlationId: string | undefined;
}) => Promise<KnowledgeSearchResult>;

type KiContextCitation = {
  chunk_id: string;
  doc_id: string;
  title: string;
  excerpt: string;
  version: number;
  score: number;
};

/**
 * Consome o agente KI (ADR-NX-009): POST /api/v1/knowledge/context.
 * Timeout curto + fail-open — não derruba completion se KI cair.
 */
export function createKiSearch(kiBaseUrl: string | null): KnowledgeSearchFn {
  return async (input) => {
    if (!kiBaseUrl) {
      return { citations: [], contextPack: '' };
    }
    const q = input.query.trim().slice(0, 500);
    if (!q) {
      return { citations: [], contextPack: '' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const url = new URL('/api/v1/knowledge/context', kiBaseUrl);
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(input.authorization ? { Authorization: input.authorization } : {}),
          'X-Tenant-Id': input.tenantId,
          'X-User-Id': input.userId,
          ...(input.correlationId
            ? { 'X-Correlation-Id': input.correlationId }
            : {}),
        },
        body: JSON.stringify({ query: q, limit: 5 }),
      });
      if (!res.ok) {
        return { citations: [], contextPack: '' };
      }
      const body = (await res.json()) as {
        citations?: KiContextCitation[];
        context_pack?: { text?: string; empty?: boolean };
      };
      const citations = (body.citations ?? []).slice(0, 5).map((hit) => ({
        source: `knowledge://${hit.doc_id}#${hit.chunk_id}`,
        title: hit.title,
        excerpt: hit.excerpt,
        chunk_id: hit.chunk_id,
        doc_id: hit.doc_id,
        version: hit.version,
        score: hit.score,
      }));
      const contextPack =
        typeof body.context_pack?.text === 'string' ? body.context_pack.text : '';
      return { citations, contextPack };
    } catch {
      return { citations: [], contextPack: '' };
    } finally {
      clearTimeout(timer);
    }
  };
}
