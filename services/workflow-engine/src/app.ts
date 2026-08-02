import {
  createLogger,
  createSatelliteApp,
  registerErasureRoute,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { loadConfig } from './config.js';
import { openRuleStore, type RuleStore } from './ruleStore.js';
import { registerWfRoutes } from './routes.js';

export async function buildApp(
  env: NodeJS.ProcessEnv = process.env,
  options?: { ruleStore?: RuleStore },
) {
  const cfg = loadConfig(env);
  const store = options?.ruleStore ?? openRuleStore(cfg.databasePath);
  const config: SatelliteConfig = {
    port: cfg.port,
    serviceName: cfg.serviceName,
    authMode: cfg.authMode,
    coreIntrospectUrl: cfg.coreIntrospectUrl,
    logLevel: cfg.logLevel,
  };
  const logger = createLogger(config.serviceName, config.logLevel);
  const app = await createSatelliteApp({
    config,
    logger,
    registerRoutes: (fastify, metrics) => {
      registerWfRoutes(fastify, metrics, store);
      // ADR-NX-029 — rules/executions are tenant-scoped automation records, no per-user PII.
      registerErasureRoute(fastify, {
        serviceName: cfg.serviceName,
        internalToken: cfg.internalToken,
        onErase: () => ({
          note: 'no_pii_duplicated_workflow_records_are_tenant_scoped',
        }),
      });
    },
  });
  app.addHook('onClose', async () => {
    if (!options?.ruleStore) {
      store.close();
    }
  });
  return app;
}
