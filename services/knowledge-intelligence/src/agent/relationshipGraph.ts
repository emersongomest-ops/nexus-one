/**
 * In-memory relationship graph — lab stand-in for Neo4j (D-KI-01).
 * Publish: Doc → Chunk MENTIONS Concept; SAME_DOC between chunks;
 * concepts co-occurring in a chunk get RELATED_TO; SAME_DOC bridges 1-hop.
 * Retrieve: chunkBoosts(query) → [0,1] per chunk (direct mention + 1-hop).
 * Big-O: index O(C·T); boost O(Q·E) concepts × edges (lab scale).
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

export class MemoryRelationshipGraph {
  /** undirected adjacency: key `${tenant}|${nodeId}` → edges */
  private readonly adj = new Map<string, Edge[]>();
  private readonly chunkConcepts = new Map<string, Set<string>>();

  clear(): void {
    this.adj.clear();
    this.chunkConcepts.clear();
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

  indexPublish(input: IndexPublishInput): void {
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
      // RELATED_TO among co-occurring concepts in this chunk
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

    // SAME_DOC between consecutive chunks (bridge for 1-hop retrieve)
    for (let i = 0; i < chunkIds.length - 1; i++) {
      this.addEdge(tenantId, `chunk:${chunkIds[i]}`, `chunk:${chunkIds[i + 1]}`, 'SAME_DOC', 0.6);
    }
  }

  /**
   * Returns boost [0,1] per chunk_id for tenant.
   * Direct MENTIONS of query concepts = 1; SAME_DOC / RELATED_TO hop = up to 0.7.
   */
  chunkBoosts(tenantId: string, query: string): Map<string, number> {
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

      // SAME_DOC neighbor of a direct-hit chunk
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
