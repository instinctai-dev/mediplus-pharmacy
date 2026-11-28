import { BrowserWindow } from 'electron';

async function withHiddenWindow<T>(html: string, fn: (w: BrowserWindow) => Promise<T>): Promise<T> {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false } });
  try {
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    return await fn(w);
  } finally { w.destroy(); }
}

/** Prints to the system default printer (shows no dialog; pass silent=false for the print dialog). */
export function printHtml(html: string, silent = false): Promise<boolean> {
  return withHiddenWindow(html, (w) => new Promise<boolean>((resolve) => {
    w.webContents.print({ silent, printBackground: true }, (ok) => resolve(ok));
  }));
}

export function htmlToPdf(html: string): Promise<Buffer> {
  return withHiddenWindow(html, (w) => w.webContents.printToPDF({ printBackground: true, pageSize: 'A4' }));
}
