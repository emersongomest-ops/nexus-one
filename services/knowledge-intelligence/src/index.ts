import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createLogger } from '@nexus-one/satellite-kit';

const cfg = loadConfig();
const logger = createLogger(cfg.serviceName, cfg.logLevel);
const app = await buildApp();

try {
  await app.listen({ port: cfg.port, host: '0.0.0.0' });
  logger.info({ port: cfg.port, service: cfg.serviceName }, 'knowledge-intelligence listening');
} catch (err) {
  logger.error(err);
  process.exit(1);
}
