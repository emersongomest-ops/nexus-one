import {
  createLogger,
  createSatelliteApp,
  registerErasureRoute,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { assertStrictStack, loadConfig } from './config.js';
import { openDocStore } from './db/openStore.js';
import { registerKiRoutes } from './routes.js';

export async function buildApp(env: NodeJS.ProcessEnv = process.env) {
  const cfg = loadConfig(env);
  assertStrictStack(cfg);
  const store = await openDocStore({
    databaseUrl: cfg.databaseUrl,
    neo4jUri: cfg.neo4jUri,
    neo4jUser: cfg.neo4jUser,
    neo4jPassword: cfg.neo4jPassword,
    neo4jDatabase: cfg.neo4jDatabase,
    openRouterApiKey: cfg.openRouterApiKey,
    embedBaseUrl: cfg.embedBaseUrl,
    embedModel: cfg.embedModel,
    openRouterHttpReferer: cfg.openRouterHttpReferer,
    openRouterAppTitle: cfg.openRouterAppTitle,
    strictStack: cfg.strictStack,
    vectorDims: cfg.vectorDims,
  });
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
      registerKiRoutes(fastify, metrics, store);
      // ADR-NX-033 — documents are tenant-scoped (no uploader user column).
      registerErasureRoute(fastify, {
        serviceName: cfg.serviceName,
        internalToken: cfg.internalToken,
        onErase: () => ({
          note: 'no_pii_duplicated_documents_are_tenant_scoped_not_user_scoped',
        }),
      });
    },
  });
  app.addHook('onClose', async () => {
    await store.close();
  });
  (app as typeof app & { knowledgeStore: typeof store }).knowledgeStore = store;
  return app;
}
