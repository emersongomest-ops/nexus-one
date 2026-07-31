export type AppConfig = {
  port: number;
  serviceName: string;
  authMode: 'dev' | 'introspect';
  coreIntrospectUrl: string | null;
  logLevel: string;
  aiProvider: 'stub';
  kiBaseUrl: string | null;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const provider = (env.AI_PROVIDER ?? 'stub').toLowerCase();
  if (provider !== 'stub') {
    throw new Error(`Unsupported AI_PROVIDER=${provider}; lab runtime only supports stub.`);
  }
  return {
    port: Number(env.PORT ?? 8005),
    serviceName: env.SERVICE_NAME ?? 'ai-gateway',
    authMode: env.NEXUS_AUTH_MODE === 'introspect' ? 'introspect' : 'dev',
    coreIntrospectUrl: env.CORE_INTROSPECT_URL?.trim() || null,
    logLevel: env.LOG_LEVEL ?? 'info',
    aiProvider: 'stub',
    kiBaseUrl: env.KI_BASE_URL?.trim() || null,
  };
}
