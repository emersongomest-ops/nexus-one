import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKiSearch } from '../src/kiSearch.js';

describe('createKiSearch → KI retrieve agent', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fail contract: uses POST /retrieve not GET /search', async () => {
    let seenMethod = '';
    let seenPath = '';
    let seenBody: unknown;
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      seenPath = url.pathname;
      seenMethod = (init?.method ?? 'GET').toUpperCase();
      seenBody = init?.body ? JSON.parse(String(init.body)) : null;
      return new Response(
        JSON.stringify({
          mode: 'hybrid_stub',
          citations: [
            {
              chunk_id: 'chk-1',
              doc_id: 'doc-1',
              title: 'Playbook boleto',
              excerpt: 'Boleto vencido exige playbook.',
              version: 1,
              score: 0.88,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const search = createKiSearch('http://ki.lab:8004');
    const citations = await search({
      query: 'boleto multa',
      tenantId: 'ten-demo',
      userId: '1',
      authorization: 'Bearer lab',
      correlationId: 'corr-1',
    });

    expect(seenMethod).toBe('POST');
    expect(seenPath).toBe('/api/v1/knowledge/retrieve');
    expect(seenBody).toMatchObject({ query: 'boleto multa', limit: 5 });
    expect(citations).toHaveLength(1);
    expect(citations[0]).toMatchObject({
      source: 'knowledge://doc-1#chk-1',
      title: 'Playbook boleto',
      excerpt: 'Boleto vencido exige playbook.',
      version: 1,
      score: 0.88,
      chunk_id: 'chk-1',
    });
  });

  it('returns [] when KI_BASE missing or KI errors', async () => {
    expect(
      await createKiSearch(null)({
        query: 'x',
        tenantId: 't',
        userId: '1',
        authorization: undefined,
        correlationId: undefined,
      }),
    ).toEqual([]);

    globalThis.fetch = async () => new Response('nope', { status: 503 });
    expect(
      await createKiSearch('http://ki.lab')({
        query: 'boleto',
        tenantId: 't',
        userId: '1',
        authorization: 'Bearer x',
        correlationId: undefined,
      }),
    ).toEqual([]);
  });
});
