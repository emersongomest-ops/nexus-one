import { resolveAuthMode } from '@nexus-one/satellite-kit';

export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  logLevel: string;
  aiProvider: 'stub' | 'openrouter';
  openRouterApiKey: string | null;
  openRouterModel: string;
  openRouterBaseUrl: string;
  openRouterHttpReferer: string | null;
  openRouterAppTitle: string | null;
  /** Security review P1 (2nd pass) — explicit upstream timeout, was previously unbounded. */
  openRouterTimeoutMs: number;
  /** Requests per rolling window, per tenant+user (Security review P1, 2nd pass). */
  completionsRateLimitMax: number;
  completionsRateLimitWindowMs: number;
  /** Max concurrent in-flight OpenRouter calls across all tenants. */
  completionsMaxConcurrency: number;
  kiBaseUrl: string | null;
  databasePath: string;
  coreBroadcastUrl: string | null;
  internalToken: string | null;
};

const ALLOWED_OPENROUTER_HOSTS = new Set(['openrouter.ai']);

function assertOpenRouterBase(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid OPENROUTER_BASE_URL: ${url}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('OPENROUTER_BASE_URL must use https.');
  }
  if (!ALLOWED_OPENROUTER_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `OPENROUTER_BASE_URL host not allowlisted (got ${parsed.hostname}).`,
    );
  }
  return parsed.toString().replace(/\/$/, '');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rawProvider = (env.AI_PROVIDER ?? 'openrouter').toLowerCase().trim();
  if (rawProvider !== 'stub' && rawProvider !== 'openrouter') {
    throw new Error(
      `Unsupported AI_PROVIDER=${rawProvider}; use stub|openrouter.`,
    );
  }

  const apiKey = env.OPENROUTER_API_KEY?.trim() || null;
  /** Sem chave → stub (lab funciona; produção coloca a chave no .env). */
  const aiProvider: 'stub' | 'openrouter' =
    rawProvider === 'openrouter' && apiKey ? 'openrouter' : 'stub';

  const baseUrl = assertOpenRouterBase(
    env.OPENROUTER_BASE_URL?.trim() || 'https://openrouter.ai/api/v1',
  );

  return {
    port: Number(env.PORT ?? 8005),
    serviceName: env.SERVICE_NAME ?? 'ai-gateway',
    // Security review P0 (2nd pass): fail-closed default, throws instead of silently
    // downgrading to header-trust dev mode. See packages/satellite-kit/src/authMode.ts.
    authMode: resolveAuthMode(env, env.SERVICE_NAME ?? 'ai-gateway'),
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    aiProvider,
    openRouterApiKey: apiKey,
    openRouterModel:
      env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini',
    openRouterBaseUrl: baseUrl,
    openRouterHttpReferer: env.OPENROUTER_HTTP_REFERER?.trim() || null,
    openRouterAppTitle: env.OPENROUTER_APP_TITLE?.trim() || 'Nexus One',
    openRouterTimeoutMs: Math.max(1000, Number(env.OPENROUTER_TIMEOUT_MS ?? 30000) || 30000),
    completionsRateLimitMax: Math.max(1, Number(env.AI_RATE_LIMIT_MAX ?? 20) || 20),
    completionsRateLimitWindowMs: Math.max(
      1000,
      Number(env.AI_RATE_LIMIT_WINDOW_MS ?? 60000) || 60000,
    ),
    completionsMaxConcurrency: Math.max(1, Number(env.AI_MAX_CONCURRENCY ?? 8) || 8),
    kiBaseUrl: env.KI_BASE_URL?.trim() || null,
    databasePath:
      env.DATABASE_PATH?.trim() || './data/ai-gateway.sqlite',
    coreBroadcastUrl: env.CORE_BROADCAST_URL?.trim() || null,
    internalToken: env.NEXUS_INTERNAL_TOKEN?.trim() || null,
  };
}
