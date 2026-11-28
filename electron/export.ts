import { BrowserWindow, dialog } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, parseJson, toCsv, toHtmlTable, toJson, toXlsx, type TableData } from './files';
import { htmlToPdf } from './print';

export type ExportFormat = 'pdf' | 'json' | 'csv' | 'xlsx';
const ext: Record<ExportFormat, string> = { pdf: 'pdf', json: 'json', csv: 'csv', xlsx: 'xlsx' };

/** Shared export helper: used by every table/report page through the ExportButton. */
export async function exportData(win: BrowserWindow | null, format: ExportFormat, data: TableData, rtl: boolean): Promise<string | null> {
  if (!ext[format]) throw new Error('Unsupported format');
  const safe = data.title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 50) || 'export';
  const opts = { title: 'Export', defaultPath: `${safe}.${ext[format]}`, filters: [{ name: format.toUpperCase(), extensions: [ext[format]] }] };
  const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
  if (r.canceled || !r.filePath) return null;
  let out: Buffer | string;
  if (format === 'csv') out = toCsv(data);
  else if (format === 'json') out = toJson(data);
  else if (format === 'xlsx') out = toXlsx(data, rtl);
  else out = await htmlToPdf(toHtmlTable(data, rtl));
  fs.writeFileSync(r.filePath, out);
  return r.filePath;
}

/** Opens a JSON or CSV file and returns its rows. The caller validates and inserts them. */
export async function pickImportFile(win: BrowserWindow | null): Promise<{ file: string; rows: Record<string, unknown>[] } | null> {
  const opts = { title: 'Import', properties: ['openFile' as const], filters: [{ name: 'JSON or CSV', extensions: ['json', 'csv'] }] };
  const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
  if (r.canceled || !r.filePaths[0]) return null;
  const file = r.filePaths[0];
  if (fs.statSync(file).size > 20 * 1024 * 1024) throw new Error('File is larger than 20 MB');
  const text = fs.readFileSync(file, 'utf8');
  const e = path.extname(file).toLowerCase();
  if (e === '.json') return { file, rows: parseJson(text) };
  if (e === '.csv') return { file, rows: parseCsv(text) };
  throw new Error('Only .json and .csv files are supported');
}
