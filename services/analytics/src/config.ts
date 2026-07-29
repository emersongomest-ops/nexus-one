export type AppConfig = {
  port: number;
  serviceName: string;
  databasePath: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  ticketIntelligenceUrl: string | null;
  billingUrl: string | null;
  logLevel: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const authMode = env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev';

  return {
    port: Number(env.PORT ?? 8008),
    serviceName: env.SERVICE_NAME ?? 'analytics',
    databasePath: env.DATABASE_PATH ?? ':memory:',
    authMode,
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    ticketIntelligenceUrl: env.TICKET_INTELLIGENCE_URL?.trim() || null,
    billingUrl: env.BILLING_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
