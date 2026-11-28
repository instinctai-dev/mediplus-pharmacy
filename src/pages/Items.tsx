import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ListQuery } from '../../shared/types';
import { call, entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { fmtMoney } from '../lib/format';
import { Badge, DataTable, ExportButton, Modal, SelectInput, TextArea, TextInput, useToast, type Column } from '../ui';

interface Item extends Record<string, unknown> { id: number; name: string; category: string; price: number; stock: number; status: 'active' | 'inactive'; notes: string | null; created_at: string }
const items = entity<Item>('items');
const empty = { name: '', category: 'general', price: '0', stock: '0', status: 'active', notes: '' };

/** Reference CRUD page: copy this for each new entity in your fork. */
export default function Items() {
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const canWrite = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: typeof empty } | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});

  const columns: Column<Item>[] = [
    { key: 'name', header: t('items.name'), sortable: true },
    { key: 'category', header: t('items.category'), sortable: true },
    { key: 'price', header: t('items.price'), sortable: true, render: (r) => fmtMoney(r.price, locale) },
    { key: 'stock', header: t('items.stock'), sortable: true, render: (r) => <Badge tone={r.stock < 10 ? 'warning' : 'success'}>{r.stock}</Badge> },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={r.status === 'active' ? 'success' : 'neutral'}>{t(r.status === 'active' ? 'common.active' : 'common.inactive')}</Badge> }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.name.trim()) { setError(t('common.required')); return; }
    const data = { name: f.name.trim(), category: f.category.trim() || 'general', price: Number(f.price), stock: Number(f.stock), status: f.status as Item['status'], notes: f.notes || null };
    try {
      if (editing.id) await items.update(editing.id, data); else await items.create(data);
      toast.push(t('common.saved'), 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Item) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try { await items.remove(r.id); toast.push(t('common.deleted'), 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const doImport = async () => {
    try { const r = await items.import(); if (r) { toast.push(t('import.done', { n: r.imported }), 'success'); setReload((n) => n + 1); } }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const printReceipt = async (r: Item) => {
    try {
      const s = await call<Record<string, string>>('settings:get');
      await call('print:receipt', { title: s.companyName || t('app.name'), subtitle: t('items.title'), lines: [{ label: r.name, qty: 1, price: r.price }], total: r.price, currency: s.currency ?? '', footer: s.receiptFooter ?? '', rtl: document.dir === 'rtl' });
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: t('items.title'),
    columns: [{ key: 'name', label: t('items.name') }, { key: 'category', label: t('items.category') }, { key: 'price', label: t('items.price') }, { key: 'stock', label: t('items.stock') }, { key: 'status', label: t('common.status') }, { key: 'notes', label: t('items.notes') }],
    rows: await items.all(query.current)
  });
  const set = (k: keyof typeof empty, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  return (
    <>
      <div className="page-head">
        <h1>{t('items.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn" title={t('import.hint')} onClick={doImport}>⬆ {t('import.button')}</button>}
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty }); }}>+ {t('items.new')}</button>}
        </div>
      </div>
      <DataTable<Item> columns={columns} fetch={items.list} reloadKey={reload} initialSearch={params.get('q') ?? ''}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => void printReceipt(r)}>🖨</button>
            {canWrite && <button className="btn sm" onClick={() => { setError(''); setEditing({ id: r.id, form: { name: r.name, category: r.category, price: String(r.price), stock: String(r.stock), status: r.status, notes: r.notes ?? '' } }); }}>{t('common.edit')}</button>}
            {canDelete && <button className="btn sm danger" onClick={() => void remove(r)}>{t('common.delete')}</button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? t('items.editTitle') : t('items.new')} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          <TextInput label={t('items.name')} value={editing.form.name} onChange={(e) => set('name', e.target.value)} error={error} autoFocus />
          <div className="form-grid">
            <TextInput label={t('items.category')} value={editing.form.category} onChange={(e) => set('category', e.target.value)} />
            <SelectInput label={t('common.status')} value={editing.form.status} onChange={(e) => set('status', e.target.value)}
              options={[{ value: 'active', label: t('common.active') }, { value: 'inactive', label: t('common.inactive') }]} />
            <TextInput label={t('items.price')} type="number" min="0" step="0.01" value={editing.form.price} onChange={(e) => set('price', e.target.value)} />
            <TextInput label={t('items.stock')} type="number" min="0" step="1" value={editing.form.stock} onChange={(e) => set('stock', e.target.value)} />
          </div>
          <TextArea label={t('items.notes')} value={editing.form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
