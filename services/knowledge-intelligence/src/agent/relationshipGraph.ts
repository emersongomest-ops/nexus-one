/**
 * Relationship graph — lab memory stand-in or Neo4j Bolt (D-KI-01).
 * Publish: Doc → Chunk MENTIONS Concept; SAME_DOC; RELATED_TO co-occurrence.
 * Retrieve: chunkBoosts(query) → [0,1] per chunk (direct + 1-hop).
 * Big-O memory: index O(C·T); boost O(Q·E). Neo4j: O(writes) / O(read Cypher).
 */

const STOP = new Set([
  'a',
  'o',
  'os',
  'as',
  'um',
  'uma',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'ou',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'para',
  'por',
  'com',
  'sem',
  'ao',
  'à',
  'se',
  'que',
  'the',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'for',
]);

export function extractConcepts(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (raw.length < 3) continue;
    if (STOP.has(raw)) continue;
    out.add(raw);
  }
  return out;
}

type EdgeRel = 'MENTIONS' | 'RELATED_TO' | 'SAME_DOC';

type Edge = { from: string; to: string; rel: EdgeRel; weight: number };

export type IndexPublishInput = {
  tenantId: string;
  docId: string;
  title: string;
  chunks: Array<{ chunkId: string; text: string }>;
};

export type RelationshipGraphBackend = 'memory' | 'neo4j';

export type RelationshipGraph = {
  readonly backend: RelationshipGraphBackend;
  indexPublish(input: IndexPublishInput): Promise<void>;
  chunkBoosts(tenantId: string, query: string): Promise<Map<string, number>>;
  clear(): Promise<void>;
  close(): Promise<void>;
};

export class MemoryRelationshipGraph implements RelationshipGraph {
  readonly backend = 'memory' as const;
  private readonly adj = new Map<string, Edge[]>();
  private readonly chunkConcepts = new Map<string, Set<string>>();

  async clear(): Promise<void> {
    this.adj.clear();
    this.chunkConcepts.clear();
  }

  async close(): Promise<void> {
    await this.clear();
  }

  private key(tenantId: string, nodeId: string): string {
    return `${tenantId}|${nodeId}`;
  }

  private addEdge(tenantId: string, from: string, to: string, rel: EdgeRel, weight = 1): void {
    if (from === to) return;
    const push = (a: string, b: string) => {
      const k = this.key(tenantId, a);
      const list = this.adj.get(k) ?? [];
      if (!list.some((e) => e.to === b && e.rel === rel)) {
        list.push({ from: a, to: b, rel, weight });
        this.adj.set(k, list);
      }
    };
    push(from, to);
    push(to, from);
  }

  async indexPublish(input: IndexPublishInput): Promise<void> {
    const { tenantId, docId, title, chunks } = input;
    const docNode = `doc:${docId}`;
    const chunkIds: string[] = [];

    for (const ch of chunks) {
      const chunkNode = `chunk:${ch.chunkId}`;
      chunkIds.push(ch.chunkId);
      this.addEdge(tenantId, docNode, chunkNode, 'SAME_DOC');
      const concepts = extractConcepts(`${title} ${ch.text}`);
      this.chunkConcepts.set(this.key(tenantId, ch.chunkId), concepts);
      const conceptList = [...concepts];
      for (const c of conceptList) {
        const conceptNode = `concept:${c}`;
        this.addEdge(tenantId, chunkNode, conceptNode, 'MENTIONS');
      }
      for (let i = 0; i < conceptList.length; i++) {
        for (let j = i + 1; j < conceptList.length; j++) {
          this.addEdge(
            tenantId,
            `concept:${conceptList[i]}`,
            `concept:${conceptList[j]}`,
            'RELATED_TO',
            0.8,
          );
        }
      }
    }

    for (let i = 0; i < chunkIds.length - 1; i++) {
      this.addEdge(tenantId, `chunk:${chunkIds[i]}`, `chunk:${chunkIds[i + 1]}`, 'SAME_DOC', 0.6);
    }
  }

  async chunkBoosts(tenantId: string, query: string): Promise<Map<string, number>> {
    return this.chunkBoostsSync(tenantId, query);
  }

  /** Sync helper for unit tests / Neo4j dual-cache. */
  chunkBoostsSync(tenantId: string, query: string): Map<string, number> {
    const qConcepts = extractConcepts(query);
    const boosts = new Map<string, number>();
    if (qConcepts.size === 0) return boosts;

    const relatedConcepts = new Set<string>(qConcepts);
    for (const c of qConcepts) {
      const edges = this.adj.get(this.key(tenantId, `concept:${c}`)) ?? [];
      for (const e of edges) {
        if (e.rel === 'RELATED_TO' && e.to.startsWith('concept:')) {
          relatedConcepts.add(e.to.slice('concept:'.length));
        }
      }
    }

    for (const [ck, concepts] of this.chunkConcepts) {
      if (!ck.startsWith(`${tenantId}|`)) continue;
      const chunkId = ck.slice(tenantId.length + 1);
      let direct = 0;
      let hop = 0;
      for (const c of concepts) {
        if (qConcepts.has(c)) direct += 1;
        else if (relatedConcepts.has(c)) hop += 1;
      }
      let score = 0;
      if (direct > 0) score = Math.min(1, 0.55 + 0.15 * direct);
      else if (hop > 0) score = Math.min(0.7, 0.35 + 0.1 * hop);

      if (score < 0.5) {
        const chunkEdges = this.adj.get(this.key(tenantId, `chunk:${chunkId}`)) ?? [];
        for (const e of chunkEdges) {
          if (e.rel !== 'SAME_DOC' || !e.to.startsWith('chunk:')) continue;
          const neighborId = e.to.slice('chunk:'.length);
          const nConcepts = this.chunkConcepts.get(this.key(tenantId, neighborId));
          if (!nConcepts) continue;
          let nDirect = 0;
          for (const c of nConcepts) if (qConcepts.has(c)) nDirect += 1;
          if (nDirect > 0) score = Math.max(score, 0.45);
        }
      }

      if (score > 0) boosts.set(chunkId, Number(score.toFixed(4)));
    }

    return boosts;
  }
}
