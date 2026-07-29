import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DDL = `
CREATE TABLE IF NOT EXISTS projection_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

export type SqliteDb = Database.Database;

export function openDatabase(databasePath: string): SqliteDb {
  if (databasePath !== ':memory:') {
    const dir = path.dirname(path.resolve(databasePath));
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.exec(DDL);
  db.prepare(
    `INSERT OR IGNORE INTO projection_meta (key, value, updated_at) VALUES ('source', 'demo_catalog', ?)`,
  ).run(new Date().toISOString());
  return db;
}
