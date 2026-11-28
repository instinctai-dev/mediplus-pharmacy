import { app, BrowserWindow, shell, session as electronSession } from 'electron';
import path from 'node:path';
import { openDb, closeDb } from './db';
import { seedAdmin } from './auth';
import { registerIpc } from './ipc';
import { ensureDemoData } from './pharmacy/ipc';

const DEV_URL = process.env.VITE_DEV_SERVER_URL;

function createWindow() {
  const win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 1100, minHeight: 700, show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
    }
  });
  win.once('ready-to-show', () => win.show());
  win.setMenuBarVisibility(false);
  // Never navigate away from the app; open external links in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!DEV_URL || !url.startsWith(DEV_URL)) e.preventDefault(); });
  if (DEV_URL) void win.loadURL(DEV_URL);
  else void win.loadFile(path.join(__dirname, '../../dist-renderer/index.html'));
}

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.whenReady().then(() => {
    electronSession.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    const database = openDb();
    seedAdmin(database);
    ensureDemoData(database);
    registerIpc();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', closeDb);
}
