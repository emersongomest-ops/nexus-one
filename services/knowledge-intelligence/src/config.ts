import { resolveAuthMode } from '@nexus-one/satellite-kit';
import { assertEmbedBaseUrl } from './agent/embedder.js';

export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  internalToken: string | null;
  logLevel: string;
  databaseUrl: string | null;
  neo4jUri: string | null;
  neo4jUser: string;
  neo4jPassword: string;
  neo4jDatabase: string | null;
  openRouterApiKey: string | null;
  embedBaseUrl: string;
  embedModel: string;
  openRouterHttpReferer: string | null;
  openRouterAppTitle: string | null;
  /** ADR-NX-010: exige Neo4j + Postgres/pgvector (fail-closed). */
  strictStack: boolean;
  vectorDims: number;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const apiKey = env.OPENROUTER_API_KEY?.trim() || env.EMBED_API_KEY?.trim() || null;
  const embedBaseUrl = assertEmbedBaseUrl(
    env.EMBED_BASE_URL?.trim() ||
      env.OPENROUTER_BASE_URL?.trim() ||
      'https://openrouter.ai/api/v1',
  );
  const strictRaw = (env.KI_STRICT_STACK ?? '').toLowerCase().trim();
  const strictStack = strictRaw === '1' || strictRaw === 'true' || strictRaw === 'yes';
  const vectorDims = Math.max(8, Number(env.KI_VECTOR_DIMS ?? 64) || 64);

  return {
    port: Number(env.PORT ?? 8004),
    serviceName: env.SERVICE_NAME ?? 'knowledge-intelligence',
    // Security review P0 (2nd pass): fail-closed default — see satellite-kit/authMode.ts.
    authMode: resolveAuthMode(env, env.SERVICE_NAME ?? 'knowledge-intelligence'),
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    internalToken: env.NEXUS_INTERNAL_TOKEN?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    databaseUrl: env.DATABASE_URL?.trim() || null,
    neo4jUri: env.NEO4J_URI?.trim() || null,
    neo4jUser: env.NEO4J_USER?.trim() || 'neo4j',
    neo4jPassword: env.NEO4J_PASSWORD ?? '',
    neo4jDatabase: env.NEO4J_DATABASE?.trim() || null,
    openRouterApiKey: apiKey,
    embedBaseUrl,
    embedModel: env.EMBED_MODEL?.trim() || 'openai/text-embedding-3-small',
    openRouterHttpReferer: env.OPENROUTER_HTTP_REFERER?.trim() || null,
    openRouterAppTitle: env.OPENROUTER_APP_TITLE?.trim() || 'Nexus One KI',
    strictStack,
    vectorDims,
  };
}

/** Throws if strict stack deps missing (boot-time). */
export function assertStrictStack(cfg: AppConfig): void {
  if (!cfg.strictStack) return;
  if (!cfg.neo4jUri) {
    throw new Error(
      'KI_STRICT_STACK requires NEO4J_URI (ADR-NX-010 Neo4j graph).',
    );
  }
  if (!cfg.databaseUrl || !cfg.databaseUrl.startsWith('postgres')) {
    throw new Error(
      'KI_STRICT_STACK requires DATABASE_URL postgres+pgvector (ADR-NX-010).',
    );
  }
}
