import { describe, expect, it, vi, afterEach } from 'vitest';
import { createEmbedder } from '../src/agent/embedder.js';
import { cosineSimilarity, embedTextStub } from '../src/agent/embeddings.js';

describe('createEmbedder', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('without API key → stub provider, 64-d', async () => {
    const embed = createEmbedder({ apiKey: null });
    const r = await embed('boleto multa');
    expect(r.provider).toBe('stub');
    expect(r.vector).toEqual(embedTextStub('boleto multa'));
    expect(r.vector.length).toBe(64);
  });

  it('with key + mocked OpenRouter → provider openrouter', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: [{ embedding: [0.1, 0.2, 0.3, 0.4], index: 0 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const embed = createEmbedder({
      apiKey: 'sk-test',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'openai/text-embedding-3-small',
      dimensions: 8,
    });
    const r = await embed('boleto');
    expect(r.provider).toBe('openrouter');
    expect(r.vector).toEqual([0.1, 0.2, 0.3, 0.4, 0, 0, 0, 0]);
  });

  it('pads short OpenRouter vectors to configured dims (min 8)', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: [{ embedding: [0.1, 0.2], index: 0 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const embed = createEmbedder({
      apiKey: 'sk-test',
      baseUrl: 'https://openrouter.ai/api/v1',
      dimensions: 8,
    });
    const r = await embed('boleto');
    expect(r.vector).toEqual([0.1, 0.2, 0, 0, 0, 0, 0, 0]);
  });

  it('fail-open: HTTP error → stub', async () => {
    globalThis.fetch = async () => new Response('nope', { status: 503 });
    const embed = createEmbedder({
      apiKey: 'sk-test',
      baseUrl: 'https://openrouter.ai/api/v1',
    });
    const r = await embed('boleto');
    expect(r.provider).toBe('stub');
    expect(r.vector.length).toBe(64);
  });

  it('cosine rejects different dims as 0 when lengths differ strictly', () => {
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0);
  });
});
