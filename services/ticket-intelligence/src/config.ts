export type AppConfig = {
  port: number;
  serviceName: string;
  databasePath: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  logLevel: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const authMode = env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev';

  return {
    port: Number(env.PORT ?? 8003),
    serviceName: env.SERVICE_NAME ?? 'ticket-intelligence',
    databasePath: env.DATABASE_PATH ?? ':memory:',
    authMode,
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
