import type { TiStore } from './tiStore.js';
import { openPgStore } from './pgStore.js';
import { openSqliteStore } from './sqliteStore.js';

export async function openTicketStore(options: {
  databaseUrl?: string | null;
  databasePath?: string;
}): Promise<TiStore> {
  if (options.databaseUrl && options.databaseUrl.startsWith('postgres')) {
    return openPgStore(options.databaseUrl);
  }
  return openSqliteStore(options.databasePath ?? ':memory:');
}
