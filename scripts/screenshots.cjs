// Dev tool: renders every screen of the built app under a virtual display and saves PNGs.
// Usage: npm run build && xvfb-run -a npx electron scripts/screenshots.cjs --user-data-dir=/tmp/mediplus-shots [outDir]
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const out = process.argv.find((a, i) => i > 1 && !a.startsWith('-')) || path.join(process.cwd(), 'screenshots');
fs.mkdirSync(out, { recursive: true });
require('../dist-electron/electron/main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const routes = ['/', '/sales', '/products', '/inventory', '/customers', '/prescriptions', '/suppliers', '/reports', '/settings', '/users'];
app.whenReady().then(async () => {
  let win;
  for (let i = 0; i < 100 && !win; i++) { await sleep(200); win = BrowserWindow.getAllWindows()[0]; }
  win.setSize(1366, 860); win.show();
  const js = (code) => win.webContents.executeJavaScript(code);
  const shot = async (name) => { await sleep(1400); const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); console.log('saved', name); };
  await sleep(2500);
  await shot('00-login');
  await js(`window.api.invoke('auth:login',{username:'admin',password:'admin123'}).then(()=>window.api.invoke('auth:changePassword',{oldPassword:'admin123',newPassword:'shotpass1'}))`);
  win.webContents.reload(); await sleep(2500);
  for (const r of routes) {
    await js(`location.hash='#${r}'`);
    await shot(String(routes.indexOf(r) + 1).padStart(2, '0') + '-' + (r === '/' ? 'pos' : r.slice(1)));
  }
  await js(`location.hash='#/'`); await sleep(1200);
  await js(`document.querySelectorAll('.prod-card .add')[0].click(); document.querySelectorAll('.prod-card .add')[2].click(); document.querySelectorAll('.prod-card .add')[2].click();`);
  await shot('11-pos-cart');
  if (process.env.SHOT_AR) { await js(`localStorage.setItem('lang','ar')`); win.webContents.reload(); await sleep(2500); for (const r of ['/', '/products', '/sales']) { await js(`location.hash='#${r}'`); await shot('ar-' + (r === '/' ? 'pos' : r.slice(1))); } }
  app.exit(0);
});
