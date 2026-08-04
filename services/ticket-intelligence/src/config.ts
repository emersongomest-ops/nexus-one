import { resolveAuthMode } from '@nexus-one/satellite-kit';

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
  /** Hours until first-response SLA due (ADR-NX-013). */
  slaFirstResponseHours: number;
  /** Minutes before due considered at_risk. */
  slaAtRiskMinutes: number;
  /** RN request: standing background SLA sweep, not just on-request. 0 disables it (tests). */
  slaSchedulerIntervalMs: number;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // Security review P0 (2nd pass): fail-closed default — see satellite-kit/authMode.ts.
  const authMode = resolveAuthMode(env, env.SERVICE_NAME ?? 'ticket-intelligence');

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
    slaFirstResponseHours: Math.max(1, Number(env.SLA_FIRST_RESPONSE_HOURS ?? 4)),
    slaAtRiskMinutes: Math.max(1, Number(env.SLA_AT_RISK_MINUTES ?? 60)),
    // 0 (default) = disabled — tests build many short-lived apps and must not leave a real
    // timer running; the compose manifest turns this on for the actual deployment.
    slaSchedulerIntervalMs: Math.max(0, Number(env.SLA_SCHEDULER_INTERVAL_MS ?? 0)),
  };
}
