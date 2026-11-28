import { useEffect, useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { pharm, pageAll, pageFetcher, type Product } from '../lib/pharm';
import { useI18n } from '../i18n';
import { fmt, useShop } from '../lib/currency';
import { useAlerts } from '../lib/useAlerts';
import { Badge, DataTable, ExportButton, Icon, Modal, SelectInput, StatCard, TextInput, useToast, type Column } from '../ui';
import { ExpiryCell, stockBadge } from './Products';

interface Movement { id: number; product_name: string; unit_desc: string | null; type: string; qty: number; balance: number; ref: string | null; note: string | null; created_at: string }
type Tab = 'stock' | 'movements';
const FILTERS = ['', 'lowOrOut', 'out', 'expiring', 'expired'] as const;

export default function Inventory() {
  const { t } = useI18n();
  const toast = useToast();
  const shop = useShop();
  const money = (n: number) => fmt(shop.currency, n);
  const { summary, refresh } = useAlerts();
  const [tab, setTab] = useState<Tab>('stock');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('');
  const [reload, setReload] = useState(0);
  const [adj, setAdj] = useState<{ p: Product; qty: string; type: string; note: string } | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});
  const [typeFilter, setTypeFilter] = useState('');
  useEffect(() => { refresh(); }, [reload, refresh]);

  const label = (f: (typeof FILTERS)[number]) => ({ '': t('inv.all'), lowOrOut: t('inv.lowOut'), out: t('prod.outBadge'), expiring: t('prod.expiringSoon'), expired: t('prod.expiredBadge') }[f]);
  const stockCols: Column<Product>[] = [
    { key: 'name', header: t('prod.product'), sortable: true, render: (r) => <div><b>{r.name}</b><div className="muted" style={{ fontSize: 11.5 }}>{r.unit_desc}</div></div> },
    { key: 'category_name', header: t('prod.category'), sortable: true, render: (r) => r.category_name ?? '-' },
    { key: 'stock', header: t('prod.stock'), sortable: true, render: (r) => <span className="row-gap" style={{ gap: 6 }}><b className="num">{r.stock}</b>{stockBadge(r, t)}</span> },
    { key: 'min_stock', header: t('inv.reorderLevel'), render: (r) => <span className="num muted">{r.min_stock}</span> },
    { key: 'cost', header: t('inv.value'), sortable: true, render: (r) => <span className="num">{money(r.stock * r.cost)}</span> },
    { key: 'expiry_date', header: t('prod.expiry'), sortable: true, render: (r) => <ExpiryCell date={r.expiry_date} warnDays={shop.expiryWarningDays} /> }
  ];
  const moveCols: Column<Movement>[] = [
    { key: 'created_at', header: t('common.date'), sortable: true },
    { key: 'product_name', header: t('prod.product'), sortable: true },
    { key: 'type', header: t('inv.type'), sortable: true, render: (r) => <Badge tone={r.type === 'sale' || r.type === 'expired' ? 'danger' : r.type === 'purchase' || r.type === 'refund' || r.type === 'initial' ? 'success' : 'info'}>{t(`inv.t.${r.type}` as 'inv.t.sale')}</Badge> },
    { key: 'qty', header: t('pos.qty'), sortable: true, render: (r) => <b className="num" style={{ color: r.qty < 0 ? 'var(--danger)' : 'var(--success)' }}>{r.qty > 0 ? '+' : ''}{r.qty}</b> },
    { key: 'balance', header: t('inv.balance'), render: (r) => <span className="num">{r.balance}</span> },
    { key: 'ref', header: t('inv.ref'), render: (r) => r.ref ?? '-' },
    { key: 'note', header: t('common.notes'), render: (r) => <span className="muted">{r.note}</span> }
  ];

  const saveAdj = async () => {
    if (!adj) return;
    const qty = Number(adj.qty);
    if (!Number.isInteger(qty) || qty === 0) { setError(t('inv.qtyInvalid')); return; }
    try {
      await pharm('inventory:adjust', { product_id: adj.p.id, qty, type: adj.type, note: adj.note });
      toast.push(t('common.saved'), 'success'); setAdj(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const filters: Record<string, string | number | null> = tab === 'stock' ? { stock_status: filter, active: 1 } : { type: typeFilter };
  const getExport = async () => tab === 'stock'
    ? { title: t('inv.title'), columns: [{ key: 'name', label: t('prod.product') }, { key: 'category_name', label: t('prod.category') }, { key: 'stock', label: t('prod.stock') }, { key: 'min_stock', label: t('inv.reorderLevel') }, { key: 'cost', label: t('prod.cost') }, { key: 'expiry_date', label: t('prod.expiry') }], rows: (await pageAll<Product>('products:page', { ...query.current, filters })) as unknown as Record<string, unknown>[] }
    : { title: t('inv.movements'), columns: [{ key: 'created_at', label: t('common.date') }, { key: 'product_name', label: t('prod.product') }, { key: 'type', label: t('inv.type') }, { key: 'qty', label: t('pos.qty') }, { key: 'balance', label: t('inv.balance') }, { key: 'ref', label: t('inv.ref') }, { key: 'note', label: t('common.notes') }], rows: (await pageAll<Movement>('inventory:page', { ...query.current, filters })) as unknown as Record<string, unknown>[] };

  return (
    <>
      <div className="page-head"><h1>{t('inv.title')}</h1><div className="toolbar"><ExportButton key={tab} getData={getExport} /></div></div>
      <div className="stats">
        <StatCard label={t('inv.units')} value={(summary?.total_units ?? 0).toLocaleString()} icon={<Icon name="inventory" />} />
        <StatCard label={t('inv.costValue')} value={money(summary?.stock_cost_value ?? 0)} icon={<Icon name="dollar" />} tone="success" />
        <StatCard label={t('inv.retailValue')} value={money(summary?.stock_retail_value ?? 0)} icon={<Icon name="trend" />} tone="success" />
        <StatCard label={t('inv.lowOut')} value={`${(summary?.low_stock ?? 0) + (summary?.out_of_stock ?? 0)}`} icon={<Icon name="alert" />} tone="warning" />
        <StatCard label={t('inv.expiryRisk')} value={`${(summary?.expired ?? 0) + (summary?.expiring_soon ?? 0)}`} icon={<Icon name="clock" />} tone="danger" />
      </div>
      <div className="tabs">
        <button className={tab === 'stock' ? 'active' : ''} onClick={() => setTab('stock')}>{t('inv.stockLevels')}</button>
        <button className={tab === 'movements' ? 'active' : ''} onClick={() => setTab('movements')}>{t('inv.movements')}</button>
      </div>
      {tab === 'stock' ? (
        <DataTable<Product> key="stock" columns={stockCols} fetch={pageFetcher<Product>('products:page')} reloadKey={reload} filters={filters} onQueryChange={(q) => { query.current = q; }}
          toolbar={<div className="chip-row">{FILTERS.map((f) => <button key={f} className={`chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{label(f)}</button>)}</div>}
          rowActions={(r) => <button className="btn sm" onClick={() => { setError(''); setAdj({ p: r, qty: '', type: 'adjustment', note: '' }); }}>{t('inv.adjust')}</button>} />
      ) : (
        <DataTable<Movement> key="mov" columns={moveCols} fetch={pageFetcher<Movement>('inventory:page')} reloadKey={reload} filters={filters} onQueryChange={(q) => { query.current = q; }} pageSizes={[25, 50, 100]}
          toolbar={<select className="select" style={{ width: 'auto' }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label={t('inv.type')}>
            <option value="">{t('inv.allTypes')}</option>{['sale', 'refund', 'purchase', 'adjustment', 'expired', 'initial'].map((x) => <option key={x} value={x}>{t(`inv.t.${x}` as 'inv.t.sale')}</option>)}
          </select>} />
      )}
      {adj && (
        <Modal title={`${t('inv.adjust')}: ${adj.p.name}`} onClose={() => setAdj(null)}
          footer={<><button className="btn" onClick={() => setAdj(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void saveAdj()}>{t('common.save')}</button></>}>
          <p className="hint">{t('inv.currentStock')}: <b>{adj.p.stock}</b></p>
          <SelectInput label={t('inv.reason')} value={adj.type} onChange={(e) => setAdj({ ...adj, type: e.target.value })} options={[{ value: 'adjustment', label: t('inv.t.adjustment') }, { value: 'expired', label: t('inv.writeOff') }]} />
          <TextInput label={t('inv.qtyChange')} type="number" step="1" placeholder="+10 / -3" value={adj.qty} onChange={(e) => setAdj({ ...adj, qty: e.target.value })} error={error} autoFocus />
          <TextInput label={t('common.notes')} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} />
        </Modal>
      )}
    </>
  );
}
