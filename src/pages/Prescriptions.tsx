import { useEffect, useMemo, useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { call } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useMoney } from '../lib/currency';
import { useI18n } from '../i18n';
import { pageAll, pageFetcher, pharm, type Customer, type Product } from '../lib/pharm';
import { Badge, DataTable, ExportButton, Icon, Modal, SelectInput, TextArea, TextInput, useToast, type Column, type Tone } from '../ui';

type RxStatus = 'pending' | 'dispensed' | 'cancelled';
type StatusKey = 'prescriptions.status.pending' | 'prescriptions.status.dispensed' | 'prescriptions.status.cancelled';
type PaymentMethod = 'cash' | 'card' | 'other';

interface PrescriptionRow extends Record<string, unknown> {
  id: number; number: string; customer_name: string | null; doctor: string; issued_date: string;
  status: RxStatus; item_count: number; sale_id: number | null;
}
interface PrescriptionItem {
  product_id: number; product_name: string; unit_desc: string | null; qty: number;
  dosage: string; price: number; stock: number;
}
interface PrescriptionDetail extends PrescriptionRow {
  customer_id: number; customer_phone: string | null; notes: string | null; items: PrescriptionItem[];
}
interface MedicineLine { product_id: number; name: string; qty: string; dosage: string }
interface CreateState {
  form: { customer_id: string; doctor: string; issued_date: string; notes: string };
  patientName: string; lines: MedicineLine[]; error: string;
}
interface ViewState {
  id: number; number: string; detail: PrescriptionDetail | null; error: string; payment: PaymentMethod; busy: boolean;
}

const localYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const statusKey = (s: string): StatusKey =>
  s === 'dispensed' ? 'prescriptions.status.dispensed' : s === 'cancelled' ? 'prescriptions.status.cancelled' : 'prescriptions.status.pending';
const statusTone = (s: string): Tone =>
  s === 'dispensed' ? 'success' : s === 'pending' ? 'warning' : 'neutral';

export default function Prescriptions() {
  const { t, dir } = useI18n();
  const { hasRole } = useAuth();
  const toast = useToast();
  const money = useMoney();
  const canWrite = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [status, setStatus] = useState<'' | RxStatus>('');
  const [creating, setCreating] = useState<CreateState | null>(null);
  const [view, setView] = useState<ViewState | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const query = useRef<ListQuery>({});
  const createOpen = creating !== null;
  const filters = useMemo(() => ({ status }), [status]);

  useEffect(() => {
    if (!createOpen) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void pharm<Customer[]>('customers:list', { search: customerSearch })
        .then((rows) => { if (alive) setCustomers(rows); })
        .catch((e: Error) => { if (alive) setCreating((c) => (c ? { ...c, error: e.message } : c)); });
    }, 150);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [createOpen, customerSearch]);

  useEffect(() => {
    if (!createOpen) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void pharm<Product[]>('products:list', { search: productSearch, limit: 20, active: 1 })
        .then((rows) => { if (alive) setProducts(rows); })
        .catch((e: Error) => { if (alive) setCreating((c) => (c ? { ...c, error: e.message } : c)); });
    }, 150);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [createOpen, productSearch]);

  const columns: Column<PrescriptionRow>[] = [
    { key: 'number', header: t('prescriptions.number'), sortable: true, render: (r) => <strong className="num">{r.number}</strong> },
    { key: 'customer_name', header: t('prescriptions.patient'), sortable: true, render: (r) => r.customer_name ?? '-' },
    { key: 'doctor', header: t('prescriptions.doctor'), sortable: true },
    { key: 'issued_date', header: t('prescriptions.date'), sortable: true },
    { key: 'item_count', header: t('prescriptions.medicinesCount'), render: (r) => <span className="num">{r.item_count}</span> },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{t(statusKey(r.status))}</Badge> }
  ];

  const chips: { value: '' | RxStatus; label: string }[] = [
    { value: '', label: t('common.all') },
    { value: 'pending', label: t('prescriptions.status.pending') },
    { value: 'dispensed', label: t('prescriptions.status.dispensed') },
    { value: 'cancelled', label: t('prescriptions.status.cancelled') }
  ];

  const openCreate = () => {
    setCustomerSearch('');
    setProductSearch('');
    setCustomers([]);
    setProducts([]);
    setCreating({ form: { customer_id: '', doctor: '', issued_date: localYmd(), notes: '' }, patientName: '', lines: [], error: '' });
  };

  const setForm = (key: keyof CreateState['form'], value: string) =>
    setCreating((c) => (c ? { ...c, form: { ...c.form, [key]: value }, error: '' } : c));

  const choosePatient = (id: string) => {
    const patient = customers.find((c) => String(c.id) === id);
    setCreating((c) => (c ? {
      ...c, form: { ...c.form, customer_id: id }, patientName: patient ? patient.name : c.patientName, error: ''
    } : c));
  };

  const addLine = (p: Product) => {
    setProductSearch('');
    setCreating((c) => (c ? { ...c, lines: [...c.lines, { product_id: p.id, name: p.name, qty: '1', dosage: '' }], error: '' } : c));
  };

  const setLine = (index: number, key: 'qty' | 'dosage', value: string) =>
    setCreating((c) => (c ? { ...c, lines: c.lines.map((l, i) => (i === index ? { ...l, [key]: value } : l)), error: '' } : c));

  const removeLine = (index: number) =>
    setCreating((c) => (c ? { ...c, lines: c.lines.filter((_, i) => i !== index) } : c));

  const create = async () => {
    if (!creating) return;
    const f = creating.form;
    if (!f.customer_id) { setCreating({ ...creating, error: t('common.required') }); return; }
    if (!f.doctor.trim()) { setCreating({ ...creating, error: t('common.required') }); return; }
    if (!creating.lines.length) { setCreating({ ...creating, error: t('prescriptions.medicineRequired') }); return; }
    if (creating.lines.some((l) => !Number.isFinite(Number(l.qty)) || Number(l.qty) <= 0)) {
      setCreating({ ...creating, error: t('prescriptions.invalidQty') });
      return;
    }
    try {
      const result = await pharm<{ id: number; number: string }>('prescriptions:create', {
        customer_id: Number(f.customer_id),
        doctor: f.doctor.trim(),
        issued_date: f.issued_date,
        notes: f.notes.trim(),
        items: creating.lines.map((l) => ({ product_id: l.product_id, qty: Number(l.qty), dosage: l.dosage.trim() }))
      });
      toast.push(t('prescriptions.created', { number: result.number }), 'success');
      setCreating(null);
      setReload((n) => n + 1);
    } catch (e) { setCreating((c) => (c ? { ...c, error: (e as Error).message } : c)); }
  };

  const openView = async (row: PrescriptionRow) => {
    setView({ id: row.id, number: row.number, detail: null, error: '', payment: 'cash', busy: false });
    try {
      const detail = await pharm<PrescriptionDetail>('prescriptions:get', { id: row.id });
      setView((v) => (v && v.id === row.id ? { ...v, detail } : v));
    } catch (e) {
      setView((v) => (v && v.id === row.id ? { ...v, error: (e as Error).message } : v));
    }
  };

  const refreshView = async (id: number) => {
    try {
      const detail = await pharm<PrescriptionDetail>('prescriptions:get', { id });
      setView((v) => (v && v.id === id ? { ...v, detail, busy: false, error: '' } : v));
    } catch (e) {
      setView((v) => (v && v.id === id ? { ...v, busy: false, error: (e as Error).message } : v));
    }
  };

  const dispense = async () => {
    if (!view?.detail) return;
    setView((v) => (v ? { ...v, busy: true, error: '' } : v));
    try {
      const result = await pharm<{ id: number; number: string; total: number }>('prescriptions:dispense', {
        id: view.detail.id, payment_method: view.payment
      });
      toast.push(t('prescriptions.dispenseDone', { number: result.number, total: money(result.total) }), 'success');
      await refreshView(view.detail.id);
      setReload((n) => n + 1);
    } catch (e) {
      setView((v) => (v ? { ...v, busy: false, error: (e as Error).message } : v));
    }
  };

  const cancelRx = async () => {
    if (!view?.detail || !confirm(t('common.confirmDelete'))) return;
    setView((v) => (v ? { ...v, busy: true, error: '' } : v));
    try {
      await pharm('prescriptions:cancel', { id: view.detail.id });
      toast.push(t('prescriptions.cancelled'), 'success');
      await refreshView(view.detail.id);
      setReload((n) => n + 1);
    } catch (e) {
      setView((v) => (v ? { ...v, busy: false, error: (e as Error).message } : v));
    }
  };

  const printReceipt = async (id: number | null) => {
    if (!id) return;
    try { await call('pharm:printSale', { id, rtl: dir === 'rtl' }); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };

  const getExport = async () => {
    const rows = await pageAll<PrescriptionRow>('prescriptions:page', query.current);
    return {
      title: t('prescriptions.title'),
      columns: [
        { key: 'number', label: t('prescriptions.number') },
        { key: 'customer_name', label: t('prescriptions.patient') },
        { key: 'doctor', label: t('prescriptions.doctor') },
        { key: 'issued_date', label: t('prescriptions.date') },
        { key: 'item_count', label: t('prescriptions.medicinesCount') },
        { key: 'status', label: t('common.status') }
      ],
      rows: rows.map((r) => ({ ...r, status: t(statusKey(r.status)) }))
    };
  };

  const detail = view?.detail ?? null;
  const detailTotal = detail ? detail.items.reduce((sum, i) => sum + i.price * i.qty, 0) : 0;
  const shortStock = detail ? detail.items.some((i) => i.stock < i.qty) : false;
  const customerOptions = customers.map((c) => ({ value: String(c.id), label: c.phone ? `${c.name} (${c.phone})` : c.name }));
  if (creating?.form.customer_id && !customerOptions.some((o) => o.value === creating.form.customer_id)) {
    customerOptions.unshift({ value: creating.form.customer_id, label: creating.patientName });
  }
  const chosenIds = new Set(creating?.lines.map((l) => l.product_id) ?? []);
  const availableProducts = products.filter((p) => !chosenIds.has(p.id));

  return (
    <>
      <div className="page-head">
        <h1>{t('prescriptions.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={openCreate}><Icon name="plus" size={16} /> {t('prescriptions.new')}</button>}
        </div>
      </div>
      <div className="chip-row" style={{ marginBottom: 12 }}>
        {chips.map((c) => (
          <button key={c.value} className={`chip ${status === c.value ? 'active' : ''}`} onClick={() => setStatus(c.value)}>{c.label}</button>
        ))}
      </div>
      <DataTable<PrescriptionRow> columns={columns} fetch={pageFetcher<PrescriptionRow>('prescriptions:page')} reloadKey={reload}
        filters={filters} onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => void openView(r)}>{t('prescriptions.view')}</button>
          </div>
        )} />

      {creating && (
        <Modal title={t('prescriptions.new')} onClose={() => setCreating(null)}
          footer={<><button className="btn" onClick={() => setCreating(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void create()}>{t('common.save')}</button></>}>
          {creating.error && <div className="err" style={{ marginBottom: 10 }}>{creating.error}</div>}
          <div className="form-grid">
            <TextInput label={t('prescriptions.searchPatient')} placeholder={t('prescriptions.searchPatient')} value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} />
            <SelectInput label={t('prescriptions.patient')} value={creating.form.customer_id} onChange={(e) => choosePatient(e.target.value)}
              options={customerOptions.length ? customerOptions : [{ value: '', label: t('prescriptions.noPatients') }]} />
            <TextInput label={t('prescriptions.doctor')} value={creating.form.doctor} onChange={(e) => setForm('doctor', e.target.value)} />
            <TextInput label={t('prescriptions.issuedDate')} type="date" value={creating.form.issued_date} onChange={(e) => setForm('issued_date', e.target.value)} />
          </div>
          <TextArea label={t('prescriptions.notes')} value={creating.form.notes} onChange={(e) => setForm('notes', e.target.value)} />
          <h3>{t('prescriptions.medicines')}</h3>
          <TextInput label={t('prescriptions.searchProduct')} value={productSearch} onChange={(e) => setProductSearch(e.target.value)} autoComplete="off" />
          <div className="row-gap" style={{ marginBottom: 12 }}>
            {availableProducts.length === 0 ? <span className="muted">{t('prescriptions.noProducts')}</span> : availableProducts.map((p) => (
              <button key={p.id} className="btn sm" onClick={() => addLine(p)} title={`${p.name} ${money(p.price)}`}>+ {p.name}</button>
            ))}
          </div>
          {creating.lines.length === 0 ? <div className="empty">{t('prescriptions.medicineRequired')}</div> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr>
                  <th>{t('prescriptions.medicine')}</th><th>{t('prescriptions.qty')}</th>
                  <th>{t('prescriptions.dosage')}</th><th className="right">{t('common.actions')}</th>
                </tr></thead>
                <tbody>{creating.lines.map((l, i) => (
                  <tr key={l.product_id}>
                    <td>{l.name}</td>
                    <td><input className="input num" type="number" min="1" step="1" style={{ width: 80 }} value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} /></td>
                    <td><input className="input" value={l.dosage} placeholder={t('prescriptions.dosage')} onChange={(e) => setLine(i, 'dosage', e.target.value)} /></td>
                    <td className="right"><button className="btn sm danger" onClick={() => removeLine(i)}>{t('common.delete')}</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {view && (
        <Modal title={`${t('prescriptions.viewTitle')} ${view.number}`} onClose={() => setView(null)}
          footer={<>
            {detail?.status === 'dispensed' && <button className="btn" onClick={() => void printReceipt(detail.sale_id)}><Icon name="print" size={15} /> {t('prescriptions.printReceipt')}</button>}
            {detail?.status === 'pending' && canWrite && <button className="btn danger" disabled={view.busy} onClick={() => void cancelRx()}>{t('prescriptions.cancelRx')}</button>}
            <button className="btn" onClick={() => setView(null)}>{t('common.cancel')}</button>
          </>}>
          {view.error && <div className="err" style={{ marginBottom: 10 }}>{view.error}</div>}
          {!detail && !view.error && <div className="empty">{t('common.loading')}</div>}
          {detail && (
            <>
              <dl className="kv">
                <dt>{t('prescriptions.number')}</dt><dd className="num"><strong>{detail.number}</strong></dd>
                <dt>{t('prescriptions.patient')}</dt><dd>{detail.customer_name ?? '-'}</dd>
                <dt>{t('prescriptions.phone')}</dt><dd>{detail.customer_phone ?? '-'}</dd>
                <dt>{t('prescriptions.doctor')}</dt><dd>{detail.doctor}</dd>
                <dt>{t('prescriptions.date')}</dt><dd>{detail.issued_date}</dd>
                <dt>{t('common.status')}</dt><dd><Badge tone={statusTone(detail.status)}>{t(statusKey(detail.status))}</Badge></dd>
                {detail.status === 'dispensed' && <><dt>{t('prescriptions.saleNumber')}</dt><dd className="num">{detail.sale_id ?? '-'}</dd></>}
                <dt>{t('prescriptions.notes')}</dt><dd>{detail.notes || '-'}</dd>
              </dl>
              <h3 style={{ marginTop: 16 }}>{t('prescriptions.medicines')}</h3>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr>
                    <th>{t('prescriptions.medicine')}</th><th>{t('prescriptions.qty')}</th><th>{t('prescriptions.dosage')}</th>
                    <th>{t('prescriptions.unitPrice')}</th><th>{t('prescriptions.lineTotal')}</th><th>{t('prescriptions.stock')}</th>
                  </tr></thead>
                  <tbody>{detail.items.map((i) => (
                    <tr key={i.product_id}>
                      <td>{i.product_name}{i.unit_desc ? <span className="muted"> ({i.unit_desc})</span> : null}</td>
                      <td className="num">{i.qty}</td>
                      <td>{i.dosage || '-'}</td>
                      <td className="num">{money(i.price)}</td>
                      <td className="num">{money(i.price * i.qty)}</td>
                      <td><Badge tone={i.stock <= 0 ? 'danger' : i.stock < i.qty ? 'warning' : 'success'}>
                        {i.stock < i.qty ? `${i.stock} ${t('prescriptions.stockShort')}` : t('prescriptions.stockOk')}
                      </Badge></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <div className="row-gap" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                <strong>{t('prescriptions.totalBeforeTax')}</strong>
                <strong className="num">{money(detailTotal)}</strong>
              </div>
              {detail.status === 'pending' && (
                <div style={{ marginTop: 16 }}>
                  <SelectInput label={t('prescriptions.paymentMethod')} value={view.payment}
                    onChange={(e) => setView((v) => (v ? { ...v, payment: e.target.value as PaymentMethod } : v))}
                    options={[
                      { value: 'cash', label: t('prescriptions.payment.cash') },
                      { value: 'card', label: t('prescriptions.payment.card') },
                      { value: 'other', label: t('prescriptions.payment.other') }
                    ]} />
                  {shortStock && <div className="hint" style={{ color: 'var(--danger)', marginBottom: 8 }}>{t('prescriptions.noStock')}</div>}
                  <div className="hint" style={{ marginBottom: 8 }}>{t('prescriptions.taxHint')}</div>
                  <button className="btn primary" disabled={shortStock || view.busy} onClick={() => void dispense()}>{t('prescriptions.dispense')}</button>
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
