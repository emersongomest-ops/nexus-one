import {
  createLogger,
  createSatelliteApp,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { loadConfig } from './config.js';
import { registerCxRoutes } from './routes.js';

export async function buildApp(env: NodeJS.ProcessEnv = process.env) {
  const cfg = loadConfig(env);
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
    registerRoutes: registerCxRoutes,
  });
}
