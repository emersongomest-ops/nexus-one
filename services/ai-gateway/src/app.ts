import {
  createLogger,
  createSatelliteApp,
  type SatelliteConfig,
} from '@nexus-one/satellite-kit';
import { loadConfig } from './config.js';
import { ConversationStore } from './conversationStore.js';
import { createKiSearch, type KnowledgeSearchFn } from './kiSearch.js';
import {
  createCoreConversationFanout,
  type ConversationReverbFanout,
} from './reverbFanout.js';
import { registerAiRoutes } from './routes.js';

export async function buildApp(
  env: NodeJS.ProcessEnv = process.env,
  options?: {
    searchKnowledge?: KnowledgeSearchFn;
    conversationStore?: ConversationStore;
    reverbFanout?: ConversationReverbFanout;
  },
) {
  const cfg = loadConfig(env);
  const searchKnowledge = options?.searchKnowledge ?? createKiSearch(cfg.kiBaseUrl);
  const store =
    options?.conversationStore ?? new ConversationStore(cfg.databasePath);
  const reverbFanout =
    options?.reverbFanout ??
    createCoreConversationFanout({
      coreBroadcastUrl: cfg.coreBroadcastUrl,
      internalToken: cfg.internalToken,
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
      registerAiRoutes(
        fastify,
        metrics,
        searchKnowledge,
        cfg,
        store,
        reverbFanout,
      );
    },
  });
  app.addHook('onClose', async () => {
    if (!options?.conversationStore) {
      store.close();
    }
  });
  return app;
}
