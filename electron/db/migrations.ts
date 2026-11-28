import type Database from 'better-sqlite3';
import { m001 } from './migrations/001_init';
import { m002 } from './migrations/002_pharmacy';

export interface Migration {
  id: number;
  name: string;
  up: (db: Database.Database) => void;
}

/**
 * Append new migrations here. Never edit or reorder a migration that has shipped.
 * Each migration runs once, in a transaction, and is recorded in schema_migrations.
 */
export const migrations: Migration[] = [m001, m002];

export function runMigrations(db: Database.Database, list: Migration[] = migrations): number[] {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  const done = new Set((db.prepare('SELECT id FROM schema_migrations').all() as { id: number }[]).map((r) => r.id));
  const applied: number[] = [];
  for (const m of [...list].sort((a, b) => a.id - b.id)) {
    if (done.has(m.id)) continue;
    db.transaction(() => {
      m.up(db);
      db.prepare('INSERT INTO schema_migrations (id, name) VALUES (?, ?)').run(m.id, m.name);
    })();
    applied.push(m.id);
  }
  return applied;
}
