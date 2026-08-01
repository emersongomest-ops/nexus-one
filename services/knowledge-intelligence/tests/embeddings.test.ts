import { describe, expect, it } from 'vitest';
import { cosineSimilarity, embedTextStub } from '../src/agent/embeddings.js';
import { hybridRetrieveStub, type IndexedChunk } from '../src/agent/hybridRetrieve.js';

describe('embeddings stub', () => {
  it('is deterministic and fixed-dim', () => {
    const a = embedTextStub('boleto vencido multa');
    const b = embedTextStub('boleto vencido multa');
    expect(a.length).toBe(64);
    expect(a).toEqual(b);
  });

  it('cosine of identical vectors is ~1', () => {
    const v = embedTextStub('playbook financeiro');
    expect(cosineSimilarity(v, v)).toBeGreaterThan(0.99);
  });

  it('hybrid prefers cosine when embeddings present (weak lexical)', () => {
    const query = 'responsabilidade solidária do garante';
    const qEmb = embedTextStub(query);
    const chunks: IndexedChunk[] = [
      {
        chunk_id: 'noise',
        doc_id: 'd-noise',
        title: 'Receitas',
        version: 1,
        text: 'Bolo de cenoura com chocolate e cobertura.',
        tenant_id: 't',
        approved: true,
        expires_at: null,
        embedding: embedTextStub('bolo cenoura chocolate cobertura'),
      },
      {
        chunk_id: 'hit',
        doc_id: 'd-hit',
        title: 'Garantia contratual',
        version: 1,
        text: 'O fiador responde solidariamente pelas obrigações do locatário.',
        tenant_id: 't',
        approved: true,
        expires_at: null,
        embedding: embedTextStub(
          'fiador responde solidariamente obrigações locatário garantia contratual',
        ),
      },
    ];
    const citations = hybridRetrieveStub(chunks, query, 2, qEmb);
    expect(citations[0]?.chunk_id).toBe('hit');
    expect(citations[0]?.score).toBeGreaterThan(citations[1]?.score ?? 0);
  });
});
