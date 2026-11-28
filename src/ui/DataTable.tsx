import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ListQuery, ListResult } from '../../shared/types';
import { useI18n } from '../i18n';

export interface Column<T> { key: string; header: string; sortable?: boolean; render?: (row: T) => ReactNode; align?: 'start' | 'end' }

interface Props<T> {
  columns: Column<T>[];
  fetch: (q: ListQuery) => Promise<ListResult<T>>;
  /** Change this value to force a reload (after a save/delete). */
  reloadKey?: number;
  initialSearch?: string;
  filters?: ListQuery['filters'];
  rowActions?: (row: T) => ReactNode;
  pageSizes?: number[];
  /** Called with the current query so Export can reuse the same search/sort/filter. */
  onQueryChange?: (q: ListQuery) => void;
  toolbar?: ReactNode;
}

/** Server-side search, sort and pagination over any `fetch(query)` function. */
export function DataTable<T extends { id: number }>({ columns, fetch, reloadKey = 0, initialSearch = '', filters, rowActions, pageSizes = [10, 25, 50], onQueryChange, toolbar }: Props<T>) {
  const { t } = useI18n();
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState<string>('id');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [res, setRes] = useState<ListResult<T> | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => { setSearch(initialSearch); setPage(1); }, [initialSearch]);
  const filtersKey = JSON.stringify(filters ?? {});
  useEffect(() => { setPage(1); }, [filtersKey]);

  const load = useCallback(async () => {
    const id = ++seq.current;
    const q: ListQuery = { search, sort, dir, page, pageSize, filters };
    onQueryChange?.({ search, sort, dir, filters });
    setLoading(true);
    try { const r = await fetch(q); if (id === seq.current) setRes(r); }
    finally { if (id === seq.current) setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, sort, dir, page, pageSize, filtersKey, reloadKey]);

  useEffect(() => { const h = setTimeout(load, 150); return () => clearTimeout(h); }, [load]);

  const total = res?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const toggleSort = (key: string) => {
    if (sort === key) setDir(dir === 'asc' ? 'desc' : 'asc'); else { setSort(key); setDir('asc'); }
    setPage(1);
  };

  return (
    <div className="card">
      <div className="toolbar" style={{ marginBottom: 12 }}>
        <input className="input" style={{ maxWidth: 280 }} placeholder={t('common.search')} value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        {toolbar}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={c.sortable ? 'sortable' : ''} onClick={c.sortable ? () => toggleSort(c.key) : undefined}>
                  {c.header}{c.sortable && sort === c.key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              {rowActions && <th style={{ textAlign: 'end' }}>{t('common.actions')}</th>}
            </tr>
          </thead>
          <tbody>
            {res?.rows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.key} style={c.align ? { textAlign: c.align } : undefined}>
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '')}
                  </td>
                ))}
                {rowActions && <td className="actions">{rowActions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {res && res.rows.length === 0 && <div className="empty">{t('common.empty')}</div>}
        {!res && loading && <div className="empty">{t('common.loading')}</div>}
      </div>
      <div className="table-foot">
        <span>{total === 0 ? '0' : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)}`} {t('common.of')} {total}</span>
        <div className="pager">
          <select className="select" style={{ width: 'auto' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} aria-label={t('common.rows')}>
            {pageSizes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('common.prev')}</button>
          <span>{page} / {pages}</span>
          <button className="btn sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t('common.next')}</button>
        </div>
      </div>
    </div>
  );
}
