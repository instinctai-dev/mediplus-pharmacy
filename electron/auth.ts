import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { Role, SessionUser } from '../shared/types';

const KEYLEN = 64;

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, KEYLEN).toString('hex');
  return { hash, salt };
}

function verify(password: string, hash: string, salt: string): boolean {
  const a = Buffer.from(crypto.scryptSync(password, salt, KEYLEN).toString('hex'));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Creates admin/admin123 on a fresh database. The user is forced to change it on first login. */
export function seedAdmin(db: Database.Database): void {
  const n = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  if (n > 0) return;
  const { hash, salt } = hashPassword('admin123');
  db.prepare(`INSERT INTO users (username, name, role, password_hash, salt, must_change_password)
              VALUES ('admin', 'Administrator', 'admin', ?, ?, 1)`).run(hash, salt);
}

interface UserRow {
  id: number; username: string; name: string; role: Role; password_hash: string; salt: string;
  active: number; must_change_password: number;
}

const toSession = (u: UserRow): SessionUser => ({
  id: u.id, username: u.username, name: u.name, role: u.role, mustChangePassword: !!u.must_change_password
});

// Simple in-memory brute-force throttle (per username).
const attempts = new Map<string, { n: number; until: number }>();

export function login(db: Database.Database, username: string, password: string): SessionUser {
  const key = String(username).toLowerCase();
  const a = attempts.get(key);
  if (a && a.until > Date.now()) throw new Error('Too many attempts. Try again in a minute.');
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
  if (!u || !u.active || !verify(String(password), u.password_hash, u.salt)) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(key, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
    throw new Error('Invalid username or password');
  }
  attempts.delete(key);
  return toSession(u);
}

export function refreshSession(db: Database.Database, id: number): SessionUser | null {
  const u = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(id) as UserRow | undefined;
  return u ? toSession(u) : null;
}

export function changePassword(db: Database.Database, id: number, oldPw: string, newPw: string): void {
  if (typeof newPw !== 'string' || newPw.length < 6) throw new Error('Password must be at least 6 characters');
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  if (!u || !verify(String(oldPw), u.password_hash, u.salt)) throw new Error('Current password is incorrect');
  const { hash, salt } = hashPassword(newPw);
  db.prepare("UPDATE users SET password_hash=?, salt=?, must_change_password=0, updated_at=datetime('now') WHERE id=?").run(hash, salt, id);
}
