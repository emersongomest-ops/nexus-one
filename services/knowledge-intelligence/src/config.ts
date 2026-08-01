export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  logLevel: string;
  databaseUrl: string | null;
  neo4jUri: string | null;
  neo4jUser: string;
  neo4jPassword: string;
  neo4jDatabase: string | null;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 8004),
    serviceName: env.SERVICE_NAME ?? 'knowledge-intelligence',
    authMode: env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev',
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    databaseUrl: env.DATABASE_URL?.trim() || null,
    neo4jUri: env.NEO4J_URI?.trim() || null,
    neo4jUser: env.NEO4J_USER?.trim() || 'neo4j',
    neo4jPassword: env.NEO4J_PASSWORD ?? '',
    neo4jDatabase: env.NEO4J_DATABASE?.trim() || null,
  };
}
