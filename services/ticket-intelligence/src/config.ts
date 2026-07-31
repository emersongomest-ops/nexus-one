export type AppConfig = {
  port: number;
  serviceName: string;
  databasePath: string;
  databaseUrl: string | null;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  coreBroadcastUrl: string | null;
  internalToken: string | null;
  logLevel: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const authMode = env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev';

  return {
    port: Number(env.PORT ?? 8003),
    serviceName: env.SERVICE_NAME ?? 'ticket-intelligence',
    databasePath: env.DATABASE_PATH ?? ':memory:',
    databaseUrl: env.DATABASE_URL?.trim() || null,
    authMode,
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    coreBroadcastUrl: env.CORE_BROADCAST_URL?.trim() || null,
    internalToken: env.NEXUS_INTERNAL_TOKEN?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
