import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../electron/db/migrations';
import { hashPassword, login, seedAdmin } from '../electron/auth';

const fresh = () => { const db = new Database(':memory:'); runMigrations(db); return db; };

describe('migrations', () => {
  it('apply once and are idempotent', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db)).toEqual([1, 2]);
    expect(runMigrations(db)).toEqual([]);
  });
});

describe('auth', () => {
  it('seeds admin and verifies passwords', () => {
    const db = fresh();
    seedAdmin(db);
    expect(login(db, 'admin', 'admin123').mustChangePassword).toBe(true);
    expect(() => login(db, 'admin', 'nope')).toThrow();
    expect(hashPassword('a', 's').hash).toBe(hashPassword('a', 's').hash);
  });
});
