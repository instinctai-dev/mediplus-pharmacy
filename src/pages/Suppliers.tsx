import { useEffect, useMemo, useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { useI18n } from '../i18n';
import { useMoney } from '../lib/currency';
import { fmtDate, fmtNumber } from '../lib/format';
import { pageAll, pageFetcher, pharm, type Product, type Supplier } from '../lib/pharm';
import { Badge, DataTable, ExportButton, Modal, SelectInput, TextArea, TextInput, useToast, type Column, type Tone } from '../ui';

type PurchaseStatus = 'ordered' | 'received' | 'cancelled';

interface PurchaseRow extends Record<string, unknown> {
  id: number;
  number: string;
  supplier_id: number;
  supplier_name: string;
  total: number;
  status: PurchaseStatus;
  item_count: number;
  created_at: string;
  received_at: string | null;
  notes?: string | null;
}

interface PurchaseItem {
  product_id: number;
  product_name: string;
  unit_desc: string | null;
  qty: number;
  unit_cost: number;
}

interface PurchaseDetail extends PurchaseRow {
  items: PurchaseItem[];
  notes: string | null;
}

interface DraftLine {
  product_id: number;
  product_name: string;
  unit_desc: string | null;
  qty: string;
  unit_cost: string;
}

interface SupplierForm {
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  active: '0' | '1';
}

interface OrderForm {
  supplier_id: string;
  notes: string;
  lines: DraftLine[];
  error: string;
}

interface ViewState {
  row: PurchaseRow;
  detail: PurchaseDetail | null;
  error: string;
}

interface DeleteResult { archived?: boolean; deleted?: boolean }
interface CreateResult { id: number; number: string }

const emptySupplier: SupplierForm = { name: '', contact_person: '', phone: '', email: '', address: '', notes: '', active: '1' };

const statusKey = (s: PurchaseStatus) =>
  s === 'ordered' ? 'suppliers.status.ordered' : s === 'received' ? 'suppliers.status.received' : 'suppliers.status.cancelled';

const statusTone = (s: PurchaseStatus): Tone =>
  s === 'ordered' ? 'warning' : s === 'received' ? 'success' : 'neutral';

export default function Suppliers() {
  const { t, locale } = useI18n();
  const { push: pushToast } = useToast();
  const money = useMoney();
  const [tab, setTab] = useState<'suppliers' | 'orders'>('suppliers');
  const [supplierReload, setSupplierReload] = useState(0);
  const [orderReload, setOrderReload] = useState(0);
  const [supplierFilter, setSupplierFilter] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [editing, setEditing] = useState<{ id?: number; form: SupplierForm } | null>(null);
  const [supplierError, setSupplierError] = useState('');
  const [newOrder, setNewOrder] = useState<OrderForm | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [productError, setProductError] = useState('');
  const [view, setView] = useState<ViewState | null>(null);
  const [busy, setBusy] = useState(false);
  const supplierQuery = useRef<ListQuery>({});
  const orderQuery = useRef<ListQuery>({});
  const orderOpen = newOrder !== null;

  const supplierFilters = useMemo<Record<string, string | number | null>>(() => (supplierFilter ? { active: supplierFilter } : ({} as Record<string, string | number | null>)), [supplierFilter]);
  const orderFilters = useMemo<Record<string, string | number | null>>(() => (orderStatus ? { status: orderStatus } : ({} as Record<string, string | number | null>)), [orderStatus]);

  useEffect(() => {
    if (!orderOpen) return;
    if (!productSearch.trim()) { setProducts([]); setProductError(''); return; }
    let alive = true;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const rows = await pharm<Product[]>('products:list', { search: productSearch.trim(), limit: 20, active: 1 });
          if (alive) { setProducts(rows); setProductError(''); }
        } catch (e) { if (alive) setProductError((e as Error).message); }
      })();
    }, 150);
    return () => { alive = false; clearTimeout(timer); };
  }, [orderOpen, productSearch]);

  const supplierColumns: Column<Supplier>[] = [
    { key: 'name', header: t('suppliers.name'), sortable: true, render: (r) => <strong>{r.name}</strong> },
    { key: 'contact_person', header: t('suppliers.contactPerson'), sortable: true, render: (r) => r.contact_person ?? '-' },
    { key: 'phone', header: t('suppliers.phone'), render: (r) => r.phone ?? '-' },
    { key: 'email', header: t('suppliers.email'), render: (r) => r.email ?? '-' },
    { key: 'product_count', header: t('suppliers.products'), sortable: true, render: (r) => fmtNumber(r.product_count, locale) },
    { key: 'order_count', header: t('suppliers.orders'), sortable: true, render: (r) => fmtNumber(r.order_count, locale) },
    { key: 'total_purchased', header: t('suppliers.totalPurchased'), sortable: true, render: (r) => <span className="num">{money(r.total_purchased)}</span> },
    { key: 'active', header: t('common.status'), render: (r) => <Badge tone={r.active ? 'success' : 'neutral'}>{t(r.active ? 'common.active' : 'common.inactive')}</Badge> }
  ];

  const orderColumns: Column<PurchaseRow>[] = [
    { key: 'number', header: t('suppliers.orderNumber'), sortable: true },
    { key: 'supplier_name', header: t('suppliers.supplier'), sortable: true },
    { key: 'created_at', header: t('suppliers.date'), sortable: true, render: (r) => fmtDate(r.created_at, locale) },
    { key: 'item_count', header: t('suppliers.items'), render: (r) => fmtNumber(r.item_count, locale) },
    { key: 'total', header: t('suppliers.total'), sortable: true, render: (r) => <span className="num">{money(r.total)}</span> },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{t(statusKey(r.status))}</Badge> }
  ];

  const setSupplierField = (k: keyof SupplierForm, v: string) =>
    setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  const saveSupplier = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.name.trim()) { setSupplierError(t('common.required')); return; }
    try {
      await pharm('suppliers:save', {
        ...(editing.id ? { id: editing.id } : {}),
        name: f.name.trim(),
        contact_person: f.contact_person.trim(),
        phone: f.phone.trim(),
        email: f.email.trim(),
        address: f.address.trim(),
        notes: f.notes.trim(),
        active: Number(f.active)
      });
      pushToast(t('common.saved'), 'success');
      setEditing(null);
      setSupplierError('');
      setSupplierReload((n) => n + 1);
    } catch (e) { setSupplierError((e as Error).message); }
  };

  const removeSupplier = async (r: Supplier) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try {
      const res = await pharm<DeleteResult>('suppliers:delete', { id: r.id });
      pushToast(res.archived ? t('suppliers.archived') : t('common.deleted'), 'success');
      setSupplierReload((n) => n + 1);
    } catch (e) { pushToast((e as Error).message, 'error'); }
  };

  const getSupplierExport = async () => ({
    title: t('suppliers.title'),
    columns: [
      { key: 'name', label: t('suppliers.name') }, { key: 'contact_person', label: t('suppliers.contactPerson') },
      { key: 'phone', label: t('suppliers.phone') }, { key: 'email', label: t('suppliers.email') },
      { key: 'product_count', label: t('suppliers.products') }, { key: 'order_count', label: t('suppliers.orders') },
      { key: 'total_purchased', label: t('suppliers.totalPurchased') }, { key: 'active', label: t('common.status') },
      { key: 'address', label: t('suppliers.address') }, { key: 'notes', label: t('suppliers.notes') }
    ],
    rows: (await pageAll<Supplier>('suppliers:page', supplierQuery.current)).map((r) => ({
      ...r, active: r.active ? t('common.active') : t('common.inactive')
    }))
  });

  const getOrderExport = async () => ({
    title: t('suppliers.tab.orders'),
    columns: [
      { key: 'number', label: t('suppliers.orderNumber') }, { key: 'supplier_name', label: t('suppliers.supplier') },
      { key: 'created_at', label: t('suppliers.date') }, { key: 'item_count', label: t('suppliers.items') },
      { key: 'total', label: t('suppliers.total') }, { key: 'status', label: t('common.status') },
      { key: 'notes', label: t('suppliers.notes') }
    ],
    rows: (await pageAll<PurchaseRow>('purchases:page', orderQuery.current)).map((r) => ({
      ...r, status: t(statusKey(r.status))
    }))
  });

  const openNewOrder = async () => {
    setNewOrder({ supplier_id: '', notes: '', lines: [], error: '' });
    setProductSearch('');
    setProducts([]);
    setProductError('');
    try {
      const rows = await pharm<Supplier[]>('suppliers:list');
      setSuppliers(rows.filter((s) => s.active === 1));
    } catch (e) { setNewOrder((f) => (f ? { ...f, error: (e as Error).message } : f)); }
  };

  const addLine = (p: Product) => setNewOrder((f) => {
    if (!f || f.lines.some((l) => l.product_id === p.id)) return f;
    return { ...f, lines: [...f.lines, { product_id: p.id, product_name: p.name, unit_desc: p.unit_desc, qty: '1', unit_cost: String(p.cost) }] };
  });

  const setLineField = (productId: number, field: 'qty' | 'unit_cost', value: string) =>
    setNewOrder((f) => (f ? { ...f, lines: f.lines.map((l) => (l.product_id === productId ? { ...l, [field]: value } : l)) } : f));

  const removeLine = (productId: number) =>
    setNewOrder((f) => (f ? { ...f, lines: f.lines.filter((l) => l.product_id !== productId) } : f));

  const invalidQty = newOrder ? newOrder.lines.some((l) => l.qty.trim() === '' || !Number.isInteger(Number(l.qty)) || Number(l.qty) < 1) : false;
  const invalidCost = newOrder ? newOrder.lines.some((l) => l.unit_cost.trim() === '' || !Number.isFinite(Number(l.unit_cost)) || Number(l.unit_cost) < 0) : false;
  const orderValidationError = !newOrder ? ''
    : !Number(newOrder.supplier_id) ? t('suppliers.chooseSupplier')
      : newOrder.lines.length === 0 ? t('suppliers.addProduct')
        : invalidQty ? t('suppliers.invalidQty')
          : invalidCost ? t('suppliers.invalidCost') : '';
  const orderTotal = newOrder ? newOrder.lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.unit_cost) || 0), 0) : 0;

  const createOrder = async () => {
    if (!newOrder || orderValidationError) return;
    setBusy(true);
    try {
      const res = await pharm<CreateResult>('purchases:create', {
        supplier_id: Number(newOrder.supplier_id),
        notes: newOrder.notes.trim(),
        items: newOrder.lines.map((l) => ({ product_id: l.product_id, qty: Number(l.qty), unit_cost: Number(l.unit_cost) }))
      });
      pushToast(t('suppliers.orderCreated', { number: res.number }), 'success');
      setNewOrder(null);
      setOrderReload((n) => n + 1);
    } catch (e) { setNewOrder((f) => (f ? { ...f, error: (e as Error).message } : f)); }
    finally { setBusy(false); }
  };

  const openView = async (r: PurchaseRow) => {
    setView({ row: r, detail: null, error: '' });
    try {
      const detail = await pharm<PurchaseDetail>('purchases:get', { id: r.id });
      setView((v) => (v && v.row.id === r.id ? { ...v, detail } : v));
    } catch (e) { setView((v) => (v && v.row.id === r.id ? { ...v, error: (e as Error).message } : v)); }
  };

  const receiveOrder = async () => {
    if (!view || !confirm(t('suppliers.receiveConfirm'))) return;
    setBusy(true);
    try {
      await pharm('purchases:receive', { id: view.row.id });
      pushToast(t('suppliers.orderReceived'), 'success');
      setView(null);
      setOrderReload((n) => n + 1);
    } catch (e) { setView((v) => (v ? { ...v, error: (e as Error).message } : v)); }
    finally { setBusy(false); }
  };

  const cancelOrder = async () => {
    if (!view || !confirm(t('suppliers.cancelConfirm'))) return;
    setBusy(true);
    try {
      await pharm('purchases:cancel', { id: view.row.id });
      pushToast(t('suppliers.orderCancelled'), 'success');
      setView(null);
      setOrderReload((n) => n + 1);
    } catch (e) { setView((v) => (v ? { ...v, error: (e as Error).message } : v)); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head">
        <h1>{t('suppliers.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={tab === 'suppliers' ? getSupplierExport : getOrderExport} />
          {tab === 'suppliers' ? (
            <button className="btn primary" onClick={() => { setSupplierError(''); setEditing({ form: emptySupplier }); }}>+ {t('suppliers.new')}</button>
          ) : (
            <button className="btn primary" onClick={() => void openNewOrder()}>+ {t('suppliers.newOrder')}</button>
          )}
        </div>
      </div>
      <div className="tabs">
        <button className={tab === 'suppliers' ? 'active' : ''} onClick={() => setTab('suppliers')}>{t('suppliers.tab.suppliers')}</button>
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>{t('suppliers.tab.orders')}</button>
      </div>
      {tab === 'suppliers' ? (
        <DataTable<Supplier> columns={supplierColumns} fetch={pageFetcher<Supplier>('suppliers:page')} reloadKey={supplierReload}
          filters={supplierFilters} onQueryChange={(q) => { supplierQuery.current = q; }}
          toolbar={<div className="filters"><select className="select" value={supplierFilter} aria-label={t('common.status')}
            onChange={(e) => setSupplierFilter(e.target.value)}>
            <option value="">{t('common.all')}</option>
            <option value="1">{t('common.active')}</option>
            <option value="0">{t('common.inactive')}</option>
          </select></div>}
          rowActions={(r) => (
            <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
              <button className="btn sm" onClick={() => { setSupplierError(''); setEditing({ id: r.id, form: { name: r.name, contact_person: r.contact_person ?? '', phone: r.phone ?? '', email: r.email ?? '', address: r.address ?? '', notes: r.notes ?? '', active: r.active ? '1' : '0' } }); }}>{t('common.edit')}</button>
              <button className="btn sm danger" onClick={() => void removeSupplier(r)}>{t('common.delete')}</button>
            </div>
          )} />
      ) : (
        <DataTable<PurchaseRow> columns={orderColumns} fetch={pageFetcher<PurchaseRow>('purchases:page')} reloadKey={orderReload}
          filters={orderFilters} onQueryChange={(q) => { orderQuery.current = q; }}
          toolbar={<div className="filters"><select className="select" value={orderStatus} aria-label={t('common.status')}
            onChange={(e) => setOrderStatus(e.target.value)}>
            <option value="">{t('common.all')}</option>
            <option value="ordered">{t('suppliers.status.ordered')}</option>
            <option value="received">{t('suppliers.status.received')}</option>
            <option value="cancelled">{t('suppliers.status.cancelled')}</option>
          </select></div>}
          rowActions={(r) => (
            <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
              <button className="btn sm" onClick={() => void openView(r)}>{t('suppliers.view')}</button>
            </div>
          )} />
      )}
      {editing && (
        <Modal title={editing.id ? t('suppliers.editTitle') : t('suppliers.new')} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void saveSupplier()}>{t('common.save')}</button></>}>
          {supplierError && <div className="err" style={{ marginBottom: 10 }}>{supplierError}</div>}
          <div className="form-grid">
            <TextInput label={t('suppliers.name')} value={editing.form.name} onChange={(e) => setSupplierField('name', e.target.value)} autoFocus />
            <TextInput label={t('suppliers.contactPerson')} value={editing.form.contact_person} onChange={(e) => setSupplierField('contact_person', e.target.value)} />
            <TextInput label={t('suppliers.phone')} value={editing.form.phone} onChange={(e) => setSupplierField('phone', e.target.value)} />
            <TextInput label={t('suppliers.email')} type="email" value={editing.form.email} onChange={(e) => setSupplierField('email', e.target.value)} />
          </div>
          <TextInput label={t('suppliers.address')} value={editing.form.address} onChange={(e) => setSupplierField('address', e.target.value)} />
          <TextArea label={t('suppliers.notes')} value={editing.form.notes} onChange={(e) => setSupplierField('notes', e.target.value)} />
          <SelectInput label={t('common.status')} value={editing.form.active} onChange={(e) => setSupplierField('active', e.target.value)}
            options={[{ value: '1', label: t('common.active') }, { value: '0', label: t('common.inactive') }]} />
        </Modal>
      )}
      {newOrder && (
        <Modal title={t('suppliers.newOrder')} onClose={() => setNewOrder(null)}
          footer={<><button className="btn" onClick={() => setNewOrder(null)}>{t('common.cancel')}</button><button className="btn primary" disabled={!!orderValidationError || busy} onClick={() => void createOrder()}>{t('suppliers.create')}</button></>}>
          {newOrder.error && <div className="err" style={{ marginBottom: 10 }}>{newOrder.error}</div>}
          <SelectInput label={t('suppliers.supplier')} value={newOrder.supplier_id} onChange={(e) => setNewOrder((f) => (f ? { ...f, supplier_id: e.target.value } : f))}
            options={[{ value: '', label: t('suppliers.chooseSupplier') }, ...suppliers.map((s) => ({ value: String(s.id), label: s.name }))]} />
          <TextInput label={t('suppliers.productSearch')} value={productSearch} placeholder={t('suppliers.productSearchHint')} onChange={(e) => setProductSearch(e.target.value)} />
          {productError && <div className="err" style={{ marginBottom: 10 }}>{productError}</div>}
          <div className="chip-row">
            {products.length === 0 && <span className="hint">{productSearch.trim() ? t('suppliers.noProducts') : t('suppliers.productSearchHint')}</span>}
            {products.map((p) => <button type="button" className="chip" key={p.id} onClick={() => addLine(p)}>+ {p.name}</button>)}
          </div>
          <table className="table" style={{ marginTop: 12 }}>
            <thead><tr>
              <th>{t('suppliers.product')}</th><th>{t('suppliers.qty')}</th><th>{t('suppliers.unitCost')}</th>
              <th className="right">{t('suppliers.lineTotal')}</th><th>{t('common.actions')}</th>
            </tr></thead>
            <tbody>{newOrder.lines.map((l) => (
              <tr key={l.product_id}>
                <td>{l.product_name}{l.unit_desc ? <span className="muted"> ({l.unit_desc})</span> : null}</td>
                <td><input className="input" type="number" min="1" step="1" value={l.qty} aria-label={t('suppliers.qty')} onChange={(e) => setLineField(l.product_id, 'qty', e.target.value)} /></td>
                <td><input className="input" type="number" min="0" step="0.01" value={l.unit_cost} aria-label={t('suppliers.unitCost')} onChange={(e) => setLineField(l.product_id, 'unit_cost', e.target.value)} /></td>
                <td className="right num">{money(Number(l.qty) * Number(l.unit_cost))}</td>
                <td><button className="btn sm danger" onClick={() => removeLine(l.product_id)}>{t('common.delete')}</button></td>
              </tr>
            ))}</tbody>
          </table>
          {newOrder.lines.length === 0 && <div className="empty">{t('suppliers.addProduct')}</div>}
          {orderValidationError && newOrder.lines.length > 0 && <div className="err" style={{ marginTop: 10 }}>{orderValidationError}</div>}
          <div className="right" style={{ marginTop: 10 }}><strong>{t('suppliers.total')}: <span className="num">{money(orderTotal)}</span></strong></div>
          <TextArea label={t('suppliers.notes')} value={newOrder.notes} onChange={(e) => setNewOrder((f) => (f ? { ...f, notes: e.target.value } : f))} />
        </Modal>
      )}
      {view && (
        <Modal title={t('suppliers.viewTitle')} onClose={() => setView(null)}
          footer={view.detail && view.detail.status === 'ordered' ? (
            <><button className="btn danger" disabled={busy} onClick={() => void cancelOrder()}>{t('suppliers.cancelOrder')}</button><button className="btn primary" disabled={busy} onClick={() => void receiveOrder()}>{t('suppliers.receive')}</button></>
          ) : undefined}>
          {view.error && <div className="err" style={{ marginBottom: 10 }}>{view.error}</div>}
          {!view.detail && !view.error && <div className="empty">{t('common.loading')}</div>}
          {view.detail && (
            <>
              <dl className="kv">
                <dt>{t('suppliers.orderNumber')}</dt><dd>{view.detail.number}</dd>
                <dt>{t('suppliers.supplier')}</dt><dd>{view.detail.supplier_name}</dd>
                <dt>{t('suppliers.date')}</dt><dd>{fmtDate(view.detail.created_at, locale)}</dd>
                <dt>{t('common.status')}</dt><dd><Badge tone={statusTone(view.detail.status)}>{t(statusKey(view.detail.status))}</Badge></dd>
                {view.detail.received_at && <><dt>{t('suppliers.receivedAt')}</dt><dd>{fmtDate(view.detail.received_at, locale)}</dd></>}
                <dt>{t('suppliers.notes')}</dt><dd>{view.detail.notes || '-'}</dd>
              </dl>
              {view.detail.items.length === 0 ? <div className="empty">{t('common.empty')}</div> : (
                <table className="table" style={{ marginTop: 12 }}>
                  <thead><tr>
                    <th>{t('suppliers.product')}</th><th>{t('suppliers.qty')}</th><th>{t('suppliers.unitCost')}</th>
                    <th className="right">{t('suppliers.lineTotal')}</th>
                  </tr></thead>
                  <tbody>{view.detail.items.map((i) => (
                    <tr key={i.product_id}>
                      <td>{i.product_name}{i.unit_desc ? <span className="muted"> ({i.unit_desc})</span> : null}</td>
                      <td>{fmtNumber(i.qty, locale)}</td>
                      <td className="num">{money(i.unit_cost)}</td>
                      <td className="right num">{money(i.qty * i.unit_cost)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
              <div className="right" style={{ marginTop: 10 }}><strong>{t('suppliers.total')}: <span className="num">{money(view.detail.total)}</span></strong></div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
