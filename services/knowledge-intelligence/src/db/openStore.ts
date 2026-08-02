import { createEmbedder, type EmbedFn } from '../agent/embedder.js';
import { openRelationshipGraph } from '../agent/openGraph.js';
import type { RelationshipGraph } from '../agent/relationshipGraph.js';
import type { KnowledgeDocStore } from './docStore.js';
import { openMemoryStore } from './memoryStore.js';
import { openPgStore } from './pgStore.js';

export async function openDocStore(options: {
  databaseUrl?: string | null;
  neo4jUri?: string | null;
  neo4jUser?: string | null;
  neo4jPassword?: string | null;
  neo4jDatabase?: string | null;
  graph?: RelationshipGraph;
  embed?: EmbedFn;
  openRouterApiKey?: string | null;
  embedBaseUrl?: string;
  embedModel?: string;
  openRouterHttpReferer?: string | null;
  openRouterAppTitle?: string | null;
  strictStack?: boolean;
  vectorDims?: number;
}): Promise<KnowledgeDocStore> {
  const strict = Boolean(options.strictStack);
  const dims = options.vectorDims ?? 64;

  if (strict) {
    if (!options.neo4jUri?.trim()) {
      throw new Error('NEO4J_URI required (ADR-NX-010 / KI_STRICT_STACK).');
    }
    if (!options.databaseUrl?.startsWith('postgres')) {
      throw new Error('DATABASE_URL postgres+pgvector required (ADR-NX-010).');
    }
  }

  const graph =
    options.graph ??
    openRelationshipGraph({
      neo4jUri: options.neo4jUri,
      neo4jUser: options.neo4jUser,
      neo4jPassword: options.neo4jPassword,
      neo4jDatabase: options.neo4jDatabase,
      requireNeo4j: strict,
      failClosed: strict,
    });
  const embed =
    options.embed ??
    createEmbedder({
      apiKey: options.openRouterApiKey ?? null,
      baseUrl: options.embedBaseUrl,
      model: options.embedModel,
      httpReferer: options.openRouterHttpReferer,
      appTitle: options.openRouterAppTitle,
      dimensions: dims,
      failClosed: false,
    });

  if (options.databaseUrl && options.databaseUrl.startsWith('postgres')) {
    return openPgStore(options.databaseUrl, {
      graph,
      embed,
      vectorDims: dims,
      requirePgvector: strict,
    });
  }
  if (strict) {
    throw new Error('Strict stack cannot use memory store (ADR-NX-010).');
  }
  return openMemoryStore({ graph, embed });
}
