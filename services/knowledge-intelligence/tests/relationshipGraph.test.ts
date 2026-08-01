import { describe, expect, it } from 'vitest';
import { MemoryRelationshipGraph, extractConcepts } from '../src/agent/relationshipGraph.js';
import { applyGraphBoost, type Citation } from '../src/agent/hybridRetrieve.js';

describe('relationship graph stub (Neo4j lab stand-in)', () => {
  it('extractConcepts drops stopwords and short tokens', () => {
    const c = extractConcepts('O boleto e a multa do contrato');
    expect(c.has('boleto')).toBe(true);
    expect(c.has('multa')).toBe(true);
    expect(c.has('contrato')).toBe(true);
    expect(c.has('do')).toBe(false);
  });

  it('1-hop RELATED_TO boosts sibling chunk that shares related concept', () => {
    const g = new MemoryRelationshipGraph();
    g.indexPublish({
      tenantId: 't1',
      docId: 'd1',
      title: 'Playbook',
      chunks: [
        {
          chunkId: 'c-seed',
          text: 'Boleto vencido exige playbook financeiro.',
        },
        {
          chunkId: 'c-hop',
          text: 'Multa diária aplica-se após vencimento do título.',
        },
      ],
    });
    // Force RELATED_TO between boleto ↔ multa (co-occurrence normally needs same chunk;
    // indexPublish also links concepts that co-occur across SAME_DOC via bridge).
    const boosts = g.chunkBoosts('t1', 'boleto playbook');
    expect(boosts.get('c-seed') ?? 0).toBeGreaterThan(0);
    // SAME_DOC neighbor should get a positive hop boost when query hits seed concepts
    expect(boosts.get('c-hop') ?? 0).toBeGreaterThan(0);
  });

  it('applyGraphBoost re-ranks citations', () => {
    const citations: Citation[] = [
      {
        chunk_id: 'low',
        doc_id: 'd',
        title: 't',
        version: 1,
        excerpt: 'x',
        score: 0.4,
        lexical_score: 0.4,
        semantic_stub_score: 0.4,
        graph_score: 0,
      },
      {
        chunk_id: 'high',
        doc_id: 'd',
        title: 't',
        version: 1,
        excerpt: 'y',
        score: 0.35,
        lexical_score: 0.3,
        semantic_stub_score: 0.3,
        graph_score: 0,
      },
    ];
    const boosted = applyGraphBoost(citations, new Map([['high', 1], ['low', 0]]), 0.2);
    expect(boosted[0]?.chunk_id).toBe('high');
    expect(boosted[0]?.graph_score).toBe(1);
  });
});
