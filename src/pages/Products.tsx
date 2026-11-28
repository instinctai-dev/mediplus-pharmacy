import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ListQuery } from '../../shared/types';
import { pharm, pageAll, pageFetcher, type Category, type Product, type Supplier } from '../lib/pharm';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { localYmd, useShop, fmt } from '../lib/currency';
import { Badge, DataTable, ExportButton, Icon, Modal, ProductArt, SelectInput, TextInput, useToast, type Column } from '../ui';

const empty = { name: '', generic_name: '', barcode: '', category_id: '', unit_desc: '', price: '', cost: '', stock: '0', min_stock: '10', expiry_date: '', supplier_id: '', rx_required: false, active: true };
type Form = typeof empty;

export function stockBadge(p: Pick<Product, 'stock' | 'min_stock'>, t: (k: 'prod.outBadge' | 'prod.lowBadge' | 'prod.okBadge') => string) {
  if (p.stock <= 0) return <Badge tone="danger">{t('prod.outBadge')}</Badge>;
  if (p.stock <= p.min_stock) return <Badge tone="warning">{t('prod.lowBadge')}</Badge>;
  return <Badge tone="success">{t('prod.okBadge')}</Badge>;
}

export function ExpiryCell({ date, warnDays }: { date: string | null; warnDays: number }) {
  const { t } = useI18n();
  if (!date) return <span className="muted">-</span>;
  const today = localYmd();
  const soon = localYmd(new Date(Date.now() + warnDays * 86400000));
  if (date < today) return <Badge tone="danger">{date} · {t('prod.expiredBadge')}</Badge>;
  if (date <= soon) return <Badge tone="warning">{date}</Badge>;
  return <span>{date}</span>;
}

function Categories({ onClose, onChange }: { onClose: () => void; onChange: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const load = () => { void pharm<Category[]>('categories:list').then(setRows); };
  useEffect(load, []);
  const add = async () => {
    try { await pharm('categories:create', { name }); setName(''); load(); onChange(); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const del = async (c: Category) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try { await pharm('categories:delete', { id: c.id }); load(); onChange(); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={t('prod.categories')} onClose={onClose} footer={<button className="btn" onClick={onClose}>{t('common.close')}</button>}>
      <div className="row-gap" style={{ marginBottom: 12 }}>
        <input className="input" style={{ flex: 1 }} placeholder={t('prod.newCategory')} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} />
        <button className="btn primary" onClick={() => void add()}>{t('common.add')}</button>
      </div>
      <table className="table"><tbody>{rows.map((c) => (
        <tr key={c.id}><td>{c.name}</td><td className="muted">{c.product_count}</td><td className="actions"><button className="btn sm danger" onClick={() => void del(c)}>{t('common.delete')}</button></td></tr>
      ))}</tbody></table>
    </Modal>
  );
}

export default function Products() {
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const toast = useToast();
  const shop = useShop();
  const money = (n: number) => fmt(shop.currency, n);
  const [params] = useSearchParams();
  const canWrite = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [cats, setCats] = useState<Category[]>([]);
  const [sups, setSups] = useState<Supplier[]>([]);
  const [catFilter, setCatFilter] = useState('');
  const [stockFilter, setStockFilter] = useState(params.get('stock') ?? '');
  const [rxFilter, setRxFilter] = useState('');
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const [catOpen, setCatOpen] = useState(false);
  const query = useRef<ListQuery>({});

  const loadCats = () => { void pharm<Category[]>('categories:list').then(setCats); };
  useEffect(() => {
    loadCats();
    if (canWrite) void pharm<Supplier[]>('suppliers:list').then(setSups).catch(() => undefined);
  }, [canWrite]);
  useEffect(() => { setStockFilter(params.get('stock') ?? ''); }, [params]);

  const filters: ListQuery['filters'] = { category_id: catFilter, stock_status: stockFilter, rx_required: rxFilter, active: 1 };

  const columns: Column<Product>[] = [
    { key: 'name', header: t('prod.product'), sortable: true, render: (r) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <ProductArt name={r.name} size={38} />
        <div><b>{r.name}</b><div className="muted" style={{ fontSize: 11.5 }}>{[r.generic_name, r.unit_desc].filter(Boolean).join(' · ')}</div></div>
      </div>) },
    { key: 'barcode', header: t('prod.barcode'), render: (r) => <span className="num muted">{r.barcode ?? '-'}</span> },
    { key: 'category_name', header: t('prod.category'), sortable: true, render: (r) => r.category_name ?? '-' },
    { key: 'price', header: t('prod.price'), sortable: true, render: (r) => <span className="num">{money(r.price)}</span> },
    ...(canWrite ? [{ key: 'cost', header: t('prod.cost'), sortable: true, render: (r: Product) => <span className="num muted">{money(r.cost)}</span> }] : []),
    { key: 'stock', header: t('prod.stock'), sortable: true, render: (r) => <span className="row-gap" style={{ gap: 6 }}><b className="num">{r.stock}</b>{stockBadge(r, t)}</span> },
    { key: 'expiry_date', header: t('prod.expiry'), sortable: true, render: (r) => <ExpiryCell date={r.expiry_date} warnDays={shop.expiryWarningDays} /> },
    { key: 'rx', header: 'Rx', render: (r) => (r.rx_required ? <Badge tone="warning">Rx</Badge> : <span className="muted">-</span>) }
  ];

  const open = (p?: Product) => {
    setError('');
    setEditing(p ? { id: p.id, form: { name: p.name, generic_name: p.generic_name ?? '', barcode: p.barcode ?? '', category_id: p.category_id ? String(p.category_id) : '', unit_desc: p.unit_desc ?? '', price: String(p.price), cost: String(p.cost), stock: String(p.stock), min_stock: String(p.min_stock), expiry_date: p.expiry_date ?? '', supplier_id: p.supplier_id ? String(p.supplier_id) : '', rx_required: !!p.rx_required, active: !!p.active } } : { form: empty });
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));
  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.name.trim()) { setError(t('common.required')); return; }
    if (f.price === '' || !(Number(f.price) >= 0)) { setError(t('prod.priceInvalid')); return; }
    try {
      await pharm('products:save', { id: editing.id, ...f, price: Number(f.price), cost: Number(f.cost || 0), stock: Number(f.stock || 0), min_stock: Number(f.min_stock || 0), category_id: f.category_id || null, supplier_id: f.supplier_id || null });
      toast.push(t('common.saved'), 'success'); setEditing(null); setReload((n) => n + 1); loadCats();
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (p: Product) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try {
      const r = await pharm<{ archived?: boolean }>('products:delete', { id: p.id });
      toast.push(r.archived ? t('prod.archived') : t('common.deleted'), 'success'); setReload((n) => n + 1);
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: t('prod.title'),
    columns: [{ key: 'name', label: t('prod.product') }, { key: 'generic_name', label: t('prod.generic') }, { key: 'unit_desc', label: t('prod.unit') }, { key: 'barcode', label: t('prod.barcode') }, { key: 'category_name', label: t('prod.category') }, { key: 'price', label: t('prod.price') }, { key: 'cost', label: t('prod.cost') }, { key: 'stock', label: t('prod.stock') }, { key: 'expiry_date', label: t('prod.expiry') }],
    rows: (await pageAll<Product>('products:page', { ...query.current, filters })) as unknown as Record<string, unknown>[]
  });

  return (
    <>
      <div className="page-head">
        <h1>{t('prod.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn" onClick={() => setCatOpen(true)}><Icon name="list" size={16} />{t('prod.categories')}</button>}
          {canWrite && <button className="btn primary" onClick={() => open()}><Icon name="plus" size={16} />{t('prod.new')}</button>}
        </div>
      </div>
      <DataTable<Product> columns={columns} fetch={pageFetcher<Product>('products:page')} reloadKey={reload} initialSearch={params.get('q') ?? ''} filters={filters}
        onQueryChange={(q) => { query.current = q; }}
        toolbar={<div className="filters">
          <select className="select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label={t('prod.category')}>
            <option value="">{t('prod.allCategories')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="select" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} aria-label={t('prod.stock')}>
            <option value="">{t('prod.anyStock')}</option><option value="ok">{t('prod.okBadge')}</option><option value="low">{t('prod.lowBadge')}</option><option value="out">{t('prod.outBadge')}</option><option value="expiring">{t('prod.expiringSoon')}</option><option value="expired">{t('prod.expiredBadge')}</option>
          </select>
          <select className="select" value={rxFilter} onChange={(e) => setRxFilter(e.target.value)} aria-label="Rx">
            <option value="">{t('prod.anyRx')}</option><option value="1">{t('prod.rxOnly')}</option><option value="0">{t('prod.otc')}</option>
          </select>
        </div>}
        rowActions={canWrite ? (r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => open(r)} aria-label={t('common.edit')}><Icon name="edit" size={14} /></button>
            <button className="btn sm danger" onClick={() => void remove(r)} aria-label={t('common.delete')}><Icon name="trash" size={14} /></button>
          </div>) : undefined} />
      {editing && (
        <Modal title={editing.id ? t('prod.edit') : t('prod.new')} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          <TextInput label={t('prod.name')} value={editing.form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <div className="form-grid">
            <TextInput label={t('prod.generic')} value={editing.form.generic_name} onChange={(e) => set('generic_name', e.target.value)} />
            <TextInput label={t('prod.unit')} placeholder="500mg (20 Tablets)" value={editing.form.unit_desc} onChange={(e) => set('unit_desc', e.target.value)} />
            <TextInput label={t('prod.barcode')} value={editing.form.barcode} onChange={(e) => set('barcode', e.target.value)} />
            <SelectInput label={t('prod.category')} value={editing.form.category_id} onChange={(e) => set('category_id', e.target.value)} options={[{ value: '', label: '-' }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} />
            <TextInput label={t('prod.price')} type="number" min="0" step="0.01" value={editing.form.price} onChange={(e) => set('price', e.target.value)} />
            <TextInput label={t('prod.cost')} type="number" min="0" step="0.01" value={editing.form.cost} onChange={(e) => set('cost', e.target.value)} />
            <TextInput label={editing.id ? t('prod.stock') : t('prod.openingStock')} type="number" min="0" step="1" value={editing.form.stock} onChange={(e) => set('stock', e.target.value)} />
            <TextInput label={t('prod.minStock')} type="number" min="0" step="1" value={editing.form.min_stock} onChange={(e) => set('min_stock', e.target.value)} />
            <TextInput label={t('prod.expiry')} type="date" value={editing.form.expiry_date} onChange={(e) => set('expiry_date', e.target.value)} />
            <SelectInput label={t('prod.supplier')} value={editing.form.supplier_id} onChange={(e) => set('supplier_id', e.target.value)} options={[{ value: '', label: '-' }, ...sups.map((s) => ({ value: String(s.id), label: s.name }))]} />
          </div>
          <div className="row-gap" style={{ gap: 20 }}>
            <label className="row-gap"><input type="checkbox" checked={editing.form.rx_required} onChange={(e) => set('rx_required', e.target.checked)} />{t('prod.rxRequired')}</label>
            <label className="row-gap"><input type="checkbox" checked={editing.form.active} onChange={(e) => set('active', e.target.checked)} />{t('common.active')}</label>
          </div>
          {editing.id && <p className="hint">{t('prod.stockHint')}</p>}
          {error && <p className="err" style={{ color: 'var(--danger)' }}>{error}</p>}
        </Modal>
      )}
      {catOpen && <Categories onClose={() => setCatOpen(false)} onChange={loadCats} />}
      <span hidden>{locale}</span>
    </>
  );
}
