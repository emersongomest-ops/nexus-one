import { describe, expect, it } from 'vitest';
import { MemoryRelationshipGraph, extractConcepts } from '../src/agent/relationshipGraph.js';
import { applyGraphBoost, type Citation } from '../src/agent/hybridRetrieve.js';
import { openRelationshipGraph } from '../src/agent/openGraph.js';
import { Neo4jRelationshipGraph } from '../src/agent/neo4jGraph.js';
import type { Driver, ManagedTransaction, Session } from 'neo4j-driver';

describe('relationship graph stub (Neo4j lab stand-in)', () => {
  it('extractConcepts drops stopwords and short tokens', () => {
    const c = extractConcepts('O boleto e a multa do contrato');
    expect(c.has('boleto')).toBe(true);
    expect(c.has('multa')).toBe(true);
    expect(c.has('contrato')).toBe(true);
    expect(c.has('do')).toBe(false);
  });

  it('1-hop RELATED_TO boosts sibling chunk that shares related concept', async () => {
    const g = new MemoryRelationshipGraph();
    await g.indexPublish({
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
    const boosts = await g.chunkBoosts('t1', 'boleto playbook');
    expect(boosts.get('c-seed') ?? 0).toBeGreaterThan(0);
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

  it('openRelationshipGraph without URI → memory', () => {
    const g = openRelationshipGraph({});
    expect(g.backend).toBe('memory');
  });
});

describe('Neo4jRelationshipGraph with mocked driver', () => {
  it('writes Cypher on indexPublish and boosts via Cypher read', async () => {
    const runs: string[] = [];
    const empty = { records: [] as Array<{ get: (k: string) => unknown }> };
    const session: Session = {
      executeWrite: async (work: (tx: ManagedTransaction) => Promise<unknown>) => {
        const tx = {
          run: async (cypher: string) => {
            runs.push(cypher);
            return { records: [] };
          },
        } as ManagedTransaction;
        return work(tx);
      },
      executeRead: async (work: (tx: ManagedTransaction) => Promise<unknown>) => {
        const tx = {
          run: async (cypher: string) => {
            runs.push(cypher);
            if (cypher.includes('SAME_DOC')) return empty;
            if (cypher.includes('RELATED_TO')) return empty;
            return {
              records: [
                {
                  get: (k: string) => (k === 'chunkId' ? 'c1' : 1),
                },
              ],
            };
          },
        } as ManagedTransaction;
        return work(tx);
      },
      close: async () => undefined,
    } as Session;

    const driver = {
      session: () => session,
      close: async () => undefined,
    } as unknown as Driver;

    const g = new Neo4jRelationshipGraph({
      uri: 'bolt://lab',
      user: 'neo4j',
      password: 'test',
      driver,
      failClosed: true,
    });
    expect(g.backend).toBe('neo4j');

    await g.indexPublish({
      tenantId: 't1',
      docId: 'd1',
      title: 'Playbook',
      chunks: [{ chunkId: 'c1', text: 'Boleto vencido exige playbook.' }],
    });
    expect(runs.some((c) => c.includes('KiDoc'))).toBe(true);
    expect(runs.some((c) => c.includes('MENTIONS'))).toBe(true);

    const boosts = await g.chunkBoosts('t1', 'boleto');
    expect(boosts.get('c1') ?? 0).toBeGreaterThan(0);
    await g.close();
  });
});
