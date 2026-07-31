import type { KnowledgeDocStore } from './docStore.js';
import { openMemoryStore } from './memoryStore.js';
import { openPgStore } from './pgStore.js';

export async function openDocStore(options: {
  databaseUrl?: string | null;
}): Promise<KnowledgeDocStore> {
  if (options.databaseUrl && options.databaseUrl.startsWith('postgres')) {
    return openPgStore(options.databaseUrl);
  }
  return openMemoryStore();
}
