export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  internalToken: string | null;
  logLevel: string;
  /** ADR-NX-034 — SQLite path for rules (`:memory:` in tests). */
  databasePath: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 8006),
    serviceName: env.SERVICE_NAME ?? 'workflow-engine',
    authMode: env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev',
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    internalToken: env.NEXUS_INTERNAL_TOKEN?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    databasePath: env.DATABASE_PATH?.trim() || './data/workflow-engine.sqlite',
  };
}
