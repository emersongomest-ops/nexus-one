import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createLogger } from './observability/logger.js';

const config = loadConfig();
const logger = createLogger(config.serviceName, config.logLevel);

const app = await buildApp({ config, logger });

try {
  await app.listen({ port: config.port, host: '0.0.0.0' });
  logger.info({ port: config.port, service: config.serviceName }, 'ticket-intelligence listening');
} catch (err) {
  logger.error(err);
  process.exit(1);
}
