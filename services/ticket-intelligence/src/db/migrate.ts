import { loadConfig } from '../config.js';
import { migrate } from './client.js';

const config = loadConfig();
migrate(config.databasePath);
console.log(`migrated ${config.databasePath}`);
