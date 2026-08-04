import { resolveAuthMode } from '@nexus-one/satellite-kit';

export type AppConfig = {
  port: number;
  serviceName: string;
  databasePath: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  internalToken: string | null;
  ticketIntelligenceUrl: string | null;
  billingUrl: string | null;
  logLevel: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // Security review P0 (2nd pass): fail-closed default — see satellite-kit/authMode.ts.
  const authMode = resolveAuthMode(env, env.SERVICE_NAME ?? 'analytics');

  return {
    port: Number(env.PORT ?? 8008),
    serviceName: env.SERVICE_NAME ?? 'analytics',
    databasePath: env.DATABASE_PATH ?? ':memory:',
    authMode,
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    internalToken: env.NEXUS_INTERNAL_TOKEN?.trim() || null,
    ticketIntelligenceUrl: env.TICKET_INTELLIGENCE_URL?.trim() || null,
    billingUrl: env.BILLING_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
