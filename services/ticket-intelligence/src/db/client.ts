import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DDL = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY NOT NULL,
  tenant_id TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  sla_due_at TEXT,
  sla_breached_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_tenant_status_idx ON tickets (tenant_id, status);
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
  return db;
}

export function migrate(databasePath: string): void {
  const db = openDatabase(databasePath);
  db.close();
}
