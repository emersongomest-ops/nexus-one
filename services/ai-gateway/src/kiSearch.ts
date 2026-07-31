export type KnowledgeCitation = {
  source: string;
  title: string;
  excerpt: string;
};

export type KnowledgeSearchFn = (input: {
  query: string;
  tenantId: string;
  userId: string;
  authorization: string | undefined;
  correlationId: string | undefined;
}) => Promise<KnowledgeCitation[]>;

export function createKiSearch(kiBaseUrl: string | null): KnowledgeSearchFn {
  return async (input) => {
    if (!kiBaseUrl) {
      return [];
    }
    const q = input.query.trim().slice(0, 200);
    if (!q) {
      return [];
    }
    try {
      const url = new URL('/api/v1/knowledge/search', kiBaseUrl);
      url.searchParams.set('q', q);
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(input.authorization ? { Authorization: input.authorization } : {}),
          'X-Tenant-Id': input.tenantId,
          'X-User-Id': input.userId,
          ...(input.correlationId
            ? { 'X-Correlation-Id': input.correlationId }
            : {}),
        },
      });
      if (!res.ok) {
        return [];
      }
      const body = (await res.json()) as {
        data?: Array<{ id: string; title: string; excerpt: string }>;
      };
      return (body.data ?? []).slice(0, 5).map((hit) => ({
        source: `knowledge://${hit.id}`,
        title: hit.title,
        excerpt: hit.excerpt,
      }));
    } catch {
      return [];
    }
  };
}
