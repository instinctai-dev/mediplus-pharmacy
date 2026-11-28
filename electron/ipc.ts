import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { Repository } from './db/repository';
import { getDb } from './db';
import { entities } from './entities';
import { changePassword, hashPassword, login, refreshSession } from './auth';
import { backupDb, restoreDb } from './backup';
import { exportData, pickImportFile, type ExportFormat } from './export';
import { htmlToPdf, printHtml } from './print';
import { receiptHtml } from './receipt';
import { ROLES, type IpcResult, type ListQuery, type ReceiptData, type Role, type SessionUser } from '../shared/types';
import type { TableData } from './files';
import { registerPharmacy } from './pharmacy/ipc';

/** One session per app window process (single-user desktop). Lives only in memory. */
let session: SessionUser | null = null;

class IpcError extends Error { constructor(msg: string, public code = 'ERROR') { super(msg); } }

function handle<A, R>(channel: string, fn: (arg: A, e: IpcMainInvokeEvent) => R | Promise<R>, opts: { auth?: boolean; roles?: Role[] } = {}) {
  ipcMain.handle(channel, async (e, arg: A): Promise<IpcResult<R>> => {
    try {
      // Only accept calls from our own windows.
      if (!BrowserWindow.fromWebContents(e.sender)) throw new IpcError('Untrusted sender', 'FORBIDDEN');
      if (opts.auth !== false) {
        if (!session) throw new IpcError('Not signed in', 'UNAUTHENTICATED');
        if (opts.roles && !opts.roles.includes(session.role)) throw new IpcError('Not allowed', 'FORBIDDEN');
      }
      return { ok: true, data: await fn(arg, e) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err), code: err instanceof IpcError ? err.code : 'ERROR' };
    }
  });
}

function repoFor(name: unknown, action: 'read' | 'write' | 'delete') {
  const def = typeof name === 'string' ? entities[name] : undefined;
  if (!def) throw new IpcError('Unknown entity', 'NOT_FOUND');
  if (!session || !def.access[action].includes(session.role)) throw new IpcError('Not allowed', 'FORBIDDEN');
  return new Repository(getDb(), def);
}

const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const winOf = (e: IpcMainInvokeEvent) => BrowserWindow.fromWebContents(e.sender);

export function registerIpc(): void {
  // ---- auth ----
  handle<{ username: string; password: string }, SessionUser>('auth:login', (a) => {
    session = login(getDb(), String(a?.username ?? ''), String(a?.password ?? ''));
    return session;
  }, { auth: false });
  handle<void, SessionUser | null>('auth:me', () => (session ? (session = refreshSession(getDb(), session.id)) : null), { auth: false });
  handle<void, boolean>('auth:logout', () => { session = null; return true; }, { auth: false });
  handle<{ oldPassword: string; newPassword: string }, SessionUser | null>('auth:changePassword', (a) => {
    changePassword(getDb(), session!.id, a.oldPassword, a.newPassword);
    return (session = refreshSession(getDb(), session!.id));
  });

  // ---- users (admin only) ----
  const admin = { roles: ['admin'] as Role[] };
  handle<void, unknown[]>('users:list', () =>
    getDb().prepare('SELECT id, username, name, role, active, created_at FROM users ORDER BY id').all(), admin);
  handle<{ username: string; name: string; role: Role; password: string }, boolean>('users:create', (a) => {
    if (!a.username?.trim() || !a.name?.trim()) throw new Error('Username and name are required');
    if (!ROLES.includes(a.role)) throw new Error('Invalid role');
    if (!a.password || a.password.length < 6) throw new Error('Password must be at least 6 characters');
    const { hash, salt } = hashPassword(a.password);
    try {
      getDb().prepare('INSERT INTO users (username, name, role, password_hash, salt) VALUES (?,?,?,?,?)').run(a.username.trim(), a.name.trim(), a.role, hash, salt);
    } catch (e) {
      if (String(e).includes('UNIQUE')) throw new Error('Username already exists');
      throw e;
    }
    return true;
  }, admin);
  handle<{ id: number; name?: string; role?: Role; active?: boolean; password?: string }, boolean>('users:update', (a) => {
    if (!isId(a.id)) throw new Error('Bad id');
    if (a.id === session!.id && (a.active === false || (a.role && a.role !== 'admin'))) throw new Error('You cannot demote or disable yourself');
    const db = getDb();
    if (a.name?.trim()) db.prepare("UPDATE users SET name=?, updated_at=datetime('now') WHERE id=?").run(a.name.trim(), a.id);
    if (a.role) { if (!ROLES.includes(a.role)) throw new Error('Invalid role'); db.prepare('UPDATE users SET role=? WHERE id=?').run(a.role, a.id); }
    if (typeof a.active === 'boolean') db.prepare('UPDATE users SET active=? WHERE id=?').run(a.active ? 1 : 0, a.id);
    if (a.password) {
      if (a.password.length < 6) throw new Error('Password must be at least 6 characters');
      const { hash, salt } = hashPassword(a.password);
      db.prepare('UPDATE users SET password_hash=?, salt=?, must_change_password=1 WHERE id=?').run(hash, salt, a.id);
    }
    return true;
  }, admin);

  // ---- generic CRUD over registered entities ----
  handle<{ entity: string; query?: ListQuery }, unknown>('db:list', (a) => repoFor(a.entity, 'read').list(a.query));
  handle<{ entity: string; id: number }, unknown>('db:get', (a) => repoFor(a.entity, 'read').get(a.id) ?? null);
  handle<{ entity: string; data: Record<string, unknown> }, unknown>('db:create', (a) => repoFor(a.entity, 'write').create(a.data ?? {}));
  handle<{ entity: string; id: number; data: Record<string, unknown> }, unknown>('db:update', (a) => {
    if (!isId(a.id)) throw new Error('Bad id');
    return repoFor(a.entity, 'write').update(a.id, a.data ?? {}) ?? null;
  });
  handle<{ entity: string; id: number }, boolean>('db:remove', (a) => {
    if (!isId(a.id)) throw new Error('Bad id');
    return repoFor(a.entity, 'delete').remove(a.id);
  });
  /** Import rows from a JSON or CSV file into an entity. All-or-nothing (one transaction). */
  handle<{ entity: string }, { file: string; imported: number } | null>('db:import', async (a, e) => {
    const repo = repoFor(a.entity, 'write');
    const picked = await pickImportFile(winOf(e));
    if (!picked) return null;
    if (picked.rows.length > 50_000) throw new Error('Too many rows (max 50,000)');
    const db = getDb();
    db.transaction(() => {
      picked.rows.forEach((row, i) => {
        try { repo.create(row); } catch (err) { throw new Error(`Row ${i + 1}: ${err instanceof Error ? err.message : err}`); }
      });
    })();
    return { file: picked.file, imported: picked.rows.length };
  });

  // ---- settings ----
  handle<void, Record<string, string>>('settings:get', () =>
    Object.fromEntries((getDb().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]).map((r) => [r.key, r.value])), { auth: false });
  handle<Record<string, string>, boolean>('settings:set', (a) => {
    const st = getDb().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    getDb().transaction(() => { for (const [k, v] of Object.entries(a ?? {})) if (/^[\w.]{1,64}$/.test(k)) st.run(k, String(v).slice(0, 2000)); })();
    return true;
  }, { roles: ['admin', 'manager'] });

  // ---- backup / restore (admin) ----
  handle<void, string | null>('backup:create', (_a, e) => backupDb(winOf(e)), admin);
  handle<void, string | null>('backup:restore', async (_a, e) => {
    const r = await restoreDb(winOf(e));
    if (r) session = null; // data changed under us: force a new sign-in
    return r;
  }, admin);

  // ---- export / print ----
  handle<{ format: ExportFormat; data: TableData; rtl?: boolean }, string | null>('export:data', (a, e) => exportData(winOf(e), a.format, a.data, !!a.rtl));
  handle<ReceiptData & { silent?: boolean }, boolean>('print:receipt', (a) => printHtml(receiptHtml(a), !!a.silent));
  handle<ReceiptData, number>('print:receiptPdf', async (a) => (await htmlToPdf(receiptHtml(a))).length);

  registerPharmacy(getDb, handle, () => session);

  handle<void, { version: string }>('app:info', () => ({ version: app.getVersion() }), { auth: false });
}
