import {
  createLogger,
  createSatelliteApp,
  registerErasureRoute,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { openAccountStore } from './accounts/store.js';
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
  const accounts = openAccountStore(cfg.databasePath, {
    piiKey: env.CX_PII_KEY?.trim() || env.NEXUS_INTERNAL_TOKEN?.trim() || undefined,
  });
  return createSatelliteApp({
    config,
    logger,
    registerRoutes: (app, metrics) => {
      registerCxRoutes(app, metrics, { accounts });
      // ADR-NX-033 — scrub contact email (and owner when email+name match).
      registerErasureRoute(app, {
        serviceName: cfg.serviceName,
        internalToken: cfg.internalToken,
        onErase: (_userId, ctx) => accounts.scrubSubjectPii(ctx),
      });
    },
  });
}
