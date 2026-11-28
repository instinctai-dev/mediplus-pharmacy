import { useRef, useState, useEffect } from 'react';
import { call } from '../lib/api';
import { useI18n } from '../i18n';
import { useToast } from './Toast';

export interface ExportColumn { key: string; label: string }
export interface ExportPayload { title: string; columns: ExportColumn[]; rows: Record<string, unknown>[] }

/**
 * Reusable export menu (PDF / Excel / CSV / JSON). Give it a function that returns the data;
 * it works for table pages and report pages alike. Writing the file happens in the main process.
 */
export function ExportButton({ getData }: { getData: () => Promise<ExportPayload> | ExportPayload }) {
  const { t, dir } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const run = async (format: 'pdf' | 'xlsx' | 'csv' | 'json') => {
    setOpen(false); setBusy(true);
    try {
      const data = await getData();
      const path = await call<string | null>('export:data', { format, data, rtl: dir === 'rtl' });
      if (path) toast.push(t('export.done', { path }), 'success');
    } catch (e) { toast.push((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="btn" disabled={busy} onClick={() => setOpen((o) => !o)}>⬇ {t('export.button')}</button>
      {open && (
        <div className="menu">
          <button onClick={() => run('pdf')}>PDF</button>
          <button onClick={() => run('xlsx')}>Excel (.xlsx)</button>
          <button onClick={() => run('csv')}>CSV</button>
          <button onClick={() => run('json')}>JSON</button>
        </div>
      )}
    </div>
  );
}
