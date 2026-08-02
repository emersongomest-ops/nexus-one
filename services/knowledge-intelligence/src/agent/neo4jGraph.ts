/**
 * Neo4j Bolt relationship graph — durable edges; boosts from Cypher (fonte de verdade).
 * Cache memory só warm/lab fallback quando failClosed=false.
 * Docs: neo4j-driver (Context7 /neo4j/neo4j-javascript-driver).
 */
import neo4j, { type Driver, type Session } from 'neo4j-driver';
import {
  extractConcepts,
  MemoryRelationshipGraph,
  type IndexPublishInput,
  type RelationshipGraph,
} from './relationshipGraph.js';

export type Neo4jGraphConfig = {
  uri: string;
  user: string;
  password: string;
  database?: string;
  driver?: Driver;
  /** ADR-NX-010: sem fallback para cache se Cypher falhar. */
  failClosed?: boolean;
};

function scoreFromCounts(direct: number, hop: number, sameDoc: number): number {
  let score = 0;
  if (direct > 0) score = Math.min(1, 0.55 + 0.15 * direct);
  else if (hop > 0) score = Math.min(0.7, 0.35 + 0.1 * hop);
  if (score < 0.5 && sameDoc > 0) score = Math.max(score, 0.45);
  return score > 0 ? Number(score.toFixed(4)) : 0;
}

export class Neo4jRelationshipGraph implements RelationshipGraph {
  readonly backend = 'neo4j' as const;
  private readonly driver: Driver;
  private readonly database: string | undefined;
  private readonly ownsDriver: boolean;
  private readonly failClosed: boolean;
  private readonly cache = new MemoryRelationshipGraph();

  constructor(cfg: Neo4jGraphConfig) {
    this.database = cfg.database?.trim() || undefined;
    this.failClosed = Boolean(cfg.failClosed);
    if (cfg.driver) {
      this.driver = cfg.driver;
      this.ownsDriver = false;
    } else {
      this.driver = neo4j.driver(cfg.uri, neo4j.auth.basic(cfg.user, cfg.password));
      this.ownsDriver = true;
    }
  }

  private session(): Session {
    return this.database
      ? this.driver.session({ database: this.database })
      : this.driver.session();
  }

  async indexPublish(input: IndexPublishInput): Promise<void> {
    await this.cache.indexPublish(input);
    const session = this.session();
    try {
      await session.executeWrite(async (tx) => {
        const { tenantId, docId, title, chunks } = input;
        await tx.run(
          `
          MERGE (d:KiDoc {id: $docId, tenant_id: $tenantId})
          SET d.title = $title
          `,
          { docId, tenantId, title },
        );

        const chunkIds: string[] = [];
        for (const ch of chunks) {
          chunkIds.push(ch.chunkId);
          const concepts = [...extractConcepts(`${title} ${ch.text}`)];
          await tx.run(
            `
            MATCH (d:KiDoc {id: $docId, tenant_id: $tenantId})
            MERGE (ch:KiChunk {id: $chunkId, tenant_id: $tenantId})
            SET ch.doc_id = $docId
            MERGE (d)-[:HAS_CHUNK]->(ch)
            WITH ch
            UNWIND $concepts AS concept
            MERGE (c:KiConcept {name: concept, tenant_id: $tenantId})
            MERGE (ch)-[:MENTIONS]->(c)
            `,
            { docId, tenantId, chunkId: ch.chunkId, concepts },
          );

          for (let i = 0; i < concepts.length; i++) {
            for (let j = i + 1; j < concepts.length; j++) {
              await tx.run(
                `
                MATCH (a:KiConcept {name: $a, tenant_id: $tenantId})
                MATCH (b:KiConcept {name: $b, tenant_id: $tenantId})
                MERGE (a)-[:RELATED_TO]->(b)
                MERGE (b)-[:RELATED_TO]->(a)
                `,
                { tenantId, a: concepts[i], b: concepts[j] },
              );
            }
          }
        }

        for (let i = 0; i < chunkIds.length - 1; i++) {
          await tx.run(
            `
            MATCH (a:KiChunk {id: $a, tenant_id: $tenantId})
            MATCH (b:KiChunk {id: $b, tenant_id: $tenantId})
            MERGE (a)-[:SAME_DOC]->(b)
            MERGE (b)-[:SAME_DOC]->(a)
            `,
            { tenantId, a: chunkIds[i], b: chunkIds[i + 1] },
          );
        }
      });
    } catch (err) {
      if (this.failClosed) throw err;
      throw err;
    } finally {
      await session.close();
    }
  }

  async chunkBoosts(tenantId: string, query: string): Promise<Map<string, number>> {
    const qConcepts = [...extractConcepts(query)];
    if (qConcepts.length === 0) return new Map();

    const session = this.session();
    try {
      const result = await session.executeRead(async (tx) => {
        const direct = await tx.run(
          `
          MATCH (ch:KiChunk {tenant_id: $tenantId})-[:MENTIONS]->(c:KiConcept {tenant_id: $tenantId})
          WHERE c.name IN $qConcepts
          RETURN ch.id AS chunkId, count(*) AS n
          `,
          { tenantId, qConcepts },
        );
        const hop = await tx.run(
          `
          MATCH (q:KiConcept {tenant_id: $tenantId})-[:RELATED_TO]-(r:KiConcept {tenant_id: $tenantId})
          WHERE q.name IN $qConcepts AND NOT r.name IN $qConcepts
          MATCH (ch:KiChunk {tenant_id: $tenantId})-[:MENTIONS]->(r)
          RETURN ch.id AS chunkId, count(*) AS n
          `,
          { tenantId, qConcepts },
        );
        const same = await tx.run(
          `
          MATCH (seed:KiChunk {tenant_id: $tenantId})-[:MENTIONS]->(c:KiConcept {tenant_id: $tenantId})
          WHERE c.name IN $qConcepts
          MATCH (seed)-[:SAME_DOC]-(nbr:KiChunk {tenant_id: $tenantId})
          WHERE seed.id <> nbr.id
          RETURN nbr.id AS chunkId, count(*) AS n
          `,
          { tenantId, qConcepts },
        );
        return { direct, hop, same };
      });

      const directMap = new Map<string, number>();
      const hopMap = new Map<string, number>();
      const sameMap = new Map<string, number>();
      for (const rec of result.direct.records) {
        directMap.set(String(rec.get('chunkId')), Number(rec.get('n')));
      }
      for (const rec of result.hop.records) {
        hopMap.set(String(rec.get('chunkId')), Number(rec.get('n')));
      }
      for (const rec of result.same.records) {
        sameMap.set(String(rec.get('chunkId')), Number(rec.get('n')));
      }

      const ids = new Set([...directMap.keys(), ...hopMap.keys(), ...sameMap.keys()]);
      const boosts = new Map<string, number>();
      for (const id of ids) {
        const score = scoreFromCounts(
          directMap.get(id) ?? 0,
          hopMap.get(id) ?? 0,
          sameMap.get(id) ?? 0,
        );
        if (score > 0) boosts.set(id, score);
      }
      return boosts;
    } catch (err) {
      if (this.failClosed) {
        throw new Error(
          `NEO4J_BOOST_FAILED: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      return this.cache.chunkBoosts(tenantId, query);
    } finally {
      await session.close();
    }
  }

  async clear(): Promise<void> {
    await this.cache.clear();
    const session = this.session();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MATCH (n)
          WHERE n:KiDoc OR n:KiChunk OR n:KiConcept
          DETACH DELETE n
          `,
        );
      });
    } finally {
      await session.close();
    }
  }

  async close(): Promise<void> {
    await this.cache.close();
    if (this.ownsDriver) {
      await this.driver.close();
    }
  }
}
