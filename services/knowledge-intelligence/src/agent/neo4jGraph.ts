/**
 * Neo4j Bolt relationship graph — durable edges; local memory cache for boosts
 * (same ranking as MemoryRelationshipGraph). Fail-open on write: cache still works.
 * Docs: neo4j-driver driver/session/executeWrite (Context7 /neo4j/neo4j-javascript-driver).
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
  /** Injected driver for tests. */
  driver?: Driver;
};

export class Neo4jRelationshipGraph implements RelationshipGraph {
  readonly backend = 'neo4j' as const;
  private readonly driver: Driver;
  private readonly database: string | undefined;
  private readonly ownsDriver: boolean;
  private readonly cache = new MemoryRelationshipGraph();

  constructor(cfg: Neo4jGraphConfig) {
    this.database = cfg.database?.trim() || undefined;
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
    } finally {
      await session.close();
    }
  }

  async chunkBoosts(tenantId: string, query: string): Promise<Map<string, number>> {
    return this.cache.chunkBoosts(tenantId, query);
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
