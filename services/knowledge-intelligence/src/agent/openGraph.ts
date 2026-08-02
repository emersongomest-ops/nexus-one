import {
  MemoryRelationshipGraph,
  type RelationshipGraph,
} from './relationshipGraph.js';
import { Neo4jRelationshipGraph, type Neo4jGraphConfig } from './neo4jGraph.js';

export type OpenGraphOptions = {
  neo4jUri?: string | null;
  neo4jUser?: string | null;
  neo4jPassword?: string | null;
  neo4jDatabase?: string | null;
  graph?: RelationshipGraph;
  /** ADR-NX-010: exige Neo4j URI. */
  requireNeo4j?: boolean;
  failClosed?: boolean;
};

export function openRelationshipGraph(options: OpenGraphOptions = {}): RelationshipGraph {
  if (options.graph) return options.graph;
  const uri = options.neo4jUri?.trim();
  if (!uri) {
    if (options.requireNeo4j) {
      throw new Error('NEO4J_URI required (ADR-NX-010 / KI_STRICT_STACK).');
    }
    return new MemoryRelationshipGraph();
  }
  const cfg: Neo4jGraphConfig = {
    uri,
    user: options.neo4jUser?.trim() || 'neo4j',
    password: options.neo4jPassword ?? '',
    database: options.neo4jDatabase?.trim() || undefined,
    failClosed: options.failClosed,
  };
  return new Neo4jRelationshipGraph(cfg);
}
