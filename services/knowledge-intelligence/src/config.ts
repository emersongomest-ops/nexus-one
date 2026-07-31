export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  logLevel: string;
  databaseUrl: string | null;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 8004),
    serviceName: env.SERVICE_NAME ?? 'knowledge-intelligence',
    authMode: env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev',
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    databaseUrl: env.DATABASE_URL?.trim() || null,
  };
}
