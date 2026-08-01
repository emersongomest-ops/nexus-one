import {
  createLogger,
  createSatelliteApp,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { loadConfig } from './config.js';
import { createKiSearch, type KnowledgeSearchFn } from './kiSearch.js';
import { registerAiRoutes } from './routes.js';

export async function buildApp(
  env: NodeJS.ProcessEnv = process.env,
  options?: { searchKnowledge?: KnowledgeSearchFn },
) {
  const cfg = loadConfig(env);
  const searchKnowledge = options?.searchKnowledge ?? createKiSearch(cfg.kiBaseUrl);
  const config: SatelliteConfig = {
    port: cfg.port,
    serviceName: cfg.serviceName,
    authMode: cfg.authMode,
    coreIntrospectUrl: cfg.coreIntrospectUrl,
    logLevel: cfg.logLevel,
  };
  const logger = createLogger(config.serviceName, config.logLevel);
  return createSatelliteApp({
    config,
    logger,
    registerRoutes: (app, metrics) => {
      registerAiRoutes(app, metrics, searchKnowledge, cfg);
    },
  });
}
