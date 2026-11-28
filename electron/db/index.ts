import Database from 'better-sqlite3';
import { app } from 'electron';
import path from 'node:path';
import { runMigrations } from './migrations';

let db: Database.Database | null = null;

export function dbPath(): string {
  return path.join(app.getPath('userData'), 'app.db');
}

export function openDb(file = dbPath()): Database.Database {
  const d = new Database(file);
  d.pragma('journal_mode = WAL');
  d.pragma('foreign_keys = ON');
  runMigrations(d);
  db = d;
  return d;
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database is not open');
  return db;
}

export function closeDb(): void {
  if (db) {
    try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch { /* ignore */ }
    db.close();
    db = null;
  }
}
