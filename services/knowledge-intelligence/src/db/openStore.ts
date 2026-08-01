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
}): Promise<KnowledgeDocStore> {
  const graph =
    options.graph ??
    openRelationshipGraph({
      neo4jUri: options.neo4jUri,
      neo4jUser: options.neo4jUser,
      neo4jPassword: options.neo4jPassword,
      neo4jDatabase: options.neo4jDatabase,
    });
  const embed =
    options.embed ??
    createEmbedder({
      apiKey: options.openRouterApiKey ?? null,
      baseUrl: options.embedBaseUrl,
      model: options.embedModel,
      httpReferer: options.openRouterHttpReferer,
      appTitle: options.openRouterAppTitle,
    });
  if (options.databaseUrl && options.databaseUrl.startsWith('postgres')) {
    return openPgStore(options.databaseUrl, { graph, embed });
  }
  return openMemoryStore({ graph, embed });
}
