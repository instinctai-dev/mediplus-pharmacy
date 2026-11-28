import { dialog, BrowserWindow } from 'electron';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { closeDb, dbPath, getDb, openDb } from './db';
import { seedAdmin } from './auth';

const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);

export async function backupDb(win: BrowserWindow | null): Promise<string | null> {
  const opts = { title: 'Save backup', defaultPath: `backup-${stamp()}.db`, filters: [{ name: 'SQLite backup', extensions: ['db'] }] };
  const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
  if (r.canceled || !r.filePath) return null;
  await getDb().backup(r.filePath); // consistent online backup, safe while the app is running
  return r.filePath;
}

function assertValidBackup(file: string) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(16);
  fs.readSync(fd, head, 0, 16, 0);
  fs.closeSync(fd);
  if (head.toString('utf8', 0, 15) !== 'SQLite format 3') throw new Error('Not a SQLite database file');
  const t = new Database(file, { readonly: true });
  try {
    const ok = t.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','settings','schema_migrations')").all();
    if (ok.length < 3) throw new Error('File is not a backup of this application');
  } finally { t.close(); }
}

export async function restoreDb(win: BrowserWindow | null): Promise<string | null> {
  const opts = { title: 'Restore backup', properties: ['openFile' as const], filters: [{ name: 'SQLite backup', extensions: ['db'] }] };
  const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
  if (r.canceled || !r.filePaths[0]) return null;
  const src = r.filePaths[0];
  assertValidBackup(src);
  const target = dbPath();
  const safety = `${target}.before-restore-${stamp()}`;
  closeDb();
  try {
    fs.copyFileSync(target, safety); // keep the previous data in case something goes wrong
    for (const ext of ['-wal', '-shm']) fs.rmSync(target + ext, { force: true });
    fs.copyFileSync(src, target);
    const db = openDb(); // re-runs migrations if the backup is older
    seedAdmin(db);
  } catch (e) {
    fs.copyFileSync(safety, target);
    openDb();
    throw e;
  }
  return src;
}
