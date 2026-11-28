import { useEffect, useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { useMoney } from '../lib/currency';
import { fmtDate, fmtNumber } from '../lib/format';
import { pageAll, pageFetcher, pharm, type Customer } from '../lib/pharm';
import { Badge, DataTable, ExportButton, Icon, Modal, StatCard, TextArea, TextInput, useToast, type Column, type ExportPayload, type Tone } from '../ui';

interface CustomerDetail {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  birth_date: string | null;
  notes: string | null;
  created_at: string;
  sales: CustomerSale[];
  prescriptions: CustomerPrescription[];
}
interface CustomerSale { number: string; total: number; status: string; payment_method: string; created_at: string }
interface CustomerPrescription { number: string; doctor: string; issued_date: string; status: string }
interface ViewState { row: Customer; detail: CustomerDetail | null; error: string }
interface Stats { total: number; withPurchases: number; spent: number }

const empty = { name: '', phone: '', email: '', address: '', birth_date: '', notes: '' };
const statusKey = (s: string) => {
  if (s === 'completed') return 'customers.status.completed';
  if (s === 'refunded') return 'customers.status.refunded';
  if (s === 'pending') return 'customers.status.pending';
  if (s === 'dispensed') return 'customers.status.dispensed';
  if (s === 'cancelled') return 'customers.status.cancelled';
  return 'customers.status.unknown';
};
const statusTone = (s: string): Tone => {
  if (s === 'completed' || s === 'dispensed') return 'success';
  if (s === 'refunded') return 'danger';
  if (s === 'pending') return 'warning';
  return 'neutral';
};

export default function Customers() {
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const { push: pushToast } = useToast();
  const money = useMoney();
  const canWrite = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: typeof empty } | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<ViewState | null>(null);
  const [tab, setTab] = useState<'purchases' | 'prescriptions'>('purchases');
  const [stats, setStats] = useState<Stats>({ total: 0, withPurchases: 0, spent: 0 });
  const query = useRef<ListQuery>({});

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [summary, rows] = await Promise.all([
          pharm<{ total: number }>('customers:page', { pageSize: 1 }),
          pageAll<Customer>('customers:page')
        ]);
        if (!alive) return;
        setStats({
          total: summary.total,
          withPurchases: rows.filter((r) => r.orders > 0).length,
          spent: rows.reduce((sum, r) => sum + r.spent, 0)
        });
      } catch (e) {
        if (alive) pushToast((e as Error).message, 'error');
      }
    })();
    return () => { alive = false; };
  }, [reload, pushToast]);

  const columns: Column<Customer>[] = [
    { key: 'name', header: t('customers.name'), sortable: true, render: (r) => <strong>{r.name}</strong> },
    { key: 'phone', header: t('customers.phone'), sortable: true, render: (r) => r.phone ?? '-' },
    { key: 'email', header: t('customers.email'), render: (r) => r.email ?? '-' },
    { key: 'orders', header: t('customers.orders'), sortable: true },
    { key: 'spent', header: t('customers.totalSpent'), sortable: true, render: (r) => money(r.spent) },
    { key: 'last_visit', header: t('customers.lastVisit'), sortable: true, render: (r) => (r.last_visit ? fmtDate(r.last_visit, locale) : '-') }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.name.trim()) { setError(t('common.required')); return; }
    if (f.phone && !/^[0-9+()\-\s]{5,20}$/.test(f.phone)) { setError(t('customers.invalidPhone')); return; }
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { setError(t('customers.invalidEmail')); return; }
    if (f.birth_date && !/^\d{4}-\d{2}-\d{2}$/.test(f.birth_date)) { setError(t('customers.invalidBirthDate')); return; }
    try {
      const payload = {
        ...(editing.id ? { id: editing.id } : {}),
        name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(),
        address: f.address.trim(), birth_date: f.birth_date, notes: f.notes.trim()
      };
      await pharm('customers:save', payload);
      pushToast(t('common.saved'), 'success');
      setEditing(null);
      setError('');
      setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };

  const remove = async (r: Customer) => {
    if (!confirm(t('common.confirmDelete'))) return;
    try {
      await pharm('customers:delete', { id: r.id });
      pushToast(t('common.deleted'), 'success');
      setReload((n) => n + 1);
    } catch (e) { pushToast((e as Error).message, 'error'); }
  };

  const openView = async (r: Customer) => {
    setTab('purchases');
    setView({ row: r, detail: null, error: '' });
    try {
      const detail = await pharm<CustomerDetail>('customers:get', { id: r.id });
      setView((v) => (v && v.row.id === r.id ? { ...v, detail } : v));
    } catch (e) {
      setView((v) => (v && v.row.id === r.id ? { ...v, error: (e as Error).message } : v));
    }
  };

  const getExport = async (): Promise<ExportPayload> => ({
    title: t('customers.title'),
    columns: [
      { key: 'name', label: t('customers.name') }, { key: 'phone', label: t('customers.phone') },
      { key: 'email', label: t('customers.email') }, { key: 'orders', label: t('customers.orders') },
      { key: 'spent', label: t('customers.totalSpent') }, { key: 'last_visit', label: t('customers.lastVisit') },
      { key: 'address', label: t('customers.address') }, { key: 'birth_date', label: t('customers.birthDate') },
      { key: 'notes', label: t('customers.notes') }
    ],
    rows: (await pageAll<Customer>('customers:page', query.current)).map((r) => ({ ...r } as Record<string, unknown>))
  });

  const set = (k: keyof typeof empty, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  return (
    <>
      <div className="page-head">
        <h1>{t('customers.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty }); }}>+ {t('customers.new')}</button>}
        </div>
      </div>
      <div className="stats">
        <StatCard label={t('customers.title')} value={fmtNumber(stats.total, locale)} icon={<Icon name="customers" size={18} />} />
        <StatCard label={t('customers.withPurchases')} value={fmtNumber(stats.withPurchases, locale)} icon={<Icon name="checkCircle" size={18} />} tone="success" />
        <StatCard label={t('customers.totalSpent')} value={money(stats.spent)} icon={<Icon name="dollar" size={18} />} tone="warning" />
      </div>
      <DataTable<Customer> columns={columns} fetch={pageFetcher<Customer>('customers:page')} reloadKey={reload}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => void openView(r)}>{t('customers.view')}</button>
            {canWrite && <button className="btn sm" onClick={() => { setError(''); setEditing({ id: r.id, form: { name: r.name, phone: r.phone ?? '', email: r.email ?? '', address: r.address ?? '', birth_date: r.birth_date ?? '', notes: r.notes ?? '' } }); }}>{t('common.edit')}</button>}
            {canWrite && <button className="btn sm danger" onClick={() => void remove(r)}>{t('common.delete')}</button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? t('customers.editTitle') : t('customers.new')} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          {error && <div className="err" style={{ marginBottom: 10 }}>{error}</div>}
          <div className="form-grid">
            <TextInput label={t('customers.name')} value={editing.form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
            <TextInput label={t('customers.phone')} value={editing.form.phone} onChange={(e) => set('phone', e.target.value)} />
            <TextInput label={t('customers.email')} type="email" value={editing.form.email} onChange={(e) => set('email', e.target.value)} />
            <TextInput label={t('customers.birthDate')} type="date" value={editing.form.birth_date} onChange={(e) => set('birth_date', e.target.value)} />
          </div>
          <TextInput label={t('customers.address')} value={editing.form.address} onChange={(e) => set('address', e.target.value)} />
          <TextArea label={t('customers.notes')} value={editing.form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Modal>
      )}
      {view && (
        <Modal title={t('customers.viewTitle')} onClose={() => setView(null)}>
          {view.error && <div className="err" style={{ marginBottom: 10 }}>{view.error}</div>}
          {!view.detail && !view.error && <div className="empty">{t('common.loading')}</div>}
          {view.detail && (
            <>
              <dl className="kv">
                <dt>{t('customers.name')}</dt><dd>{view.detail.name}</dd>
                <dt>{t('customers.phone')}</dt><dd>{view.detail.phone ?? '-'}</dd>
                <dt>{t('customers.email')}</dt><dd>{view.detail.email ?? '-'}</dd>
                <dt>{t('customers.address')}</dt><dd>{view.detail.address ?? '-'}</dd>
                <dt>{t('customers.birthDate')}</dt><dd>{view.detail.birth_date ?? '-'}</dd>
                <dt>{t('customers.created')}</dt><dd>{fmtDate(view.detail.created_at, locale)}</dd>
                <dt>{t('customers.orders')}</dt><dd>{view.row.orders}</dd>
                <dt>{t('customers.totalSpent')}</dt><dd>{money(view.row.spent)}</dd>
                <dt>{t('customers.lastVisit')}</dt><dd>{view.row.last_visit ? fmtDate(view.row.last_visit, locale) : '-'}</dd>
                <dt>{t('customers.notes')}</dt><dd>{view.detail.notes ?? '-'}</dd>
              </dl>
              <div className="tabs" style={{ marginTop: 16 }}>
                <button className={tab === 'purchases' ? 'active' : ''} onClick={() => setTab('purchases')}>{t('customers.purchases')}</button>
                <button className={tab === 'prescriptions' ? 'active' : ''} onClick={() => setTab('prescriptions')}>{t('customers.prescriptions')}</button>
              </div>
              {tab === 'purchases' ? (
                view.detail.sales.length === 0 ? <div className="empty">{t('common.empty')}</div> : (
                  <table className="table">
                    <thead><tr>
                      <th>{t('customers.number')}</th><th>{t('customers.date')}</th><th>{t('customers.paymentMethod')}</th>
                      <th>{t('customers.total')}</th><th>{t('common.status')}</th>
                    </tr></thead>
                    <tbody>{view.detail.sales.map((s) => (
                      <tr key={s.number}>
                        <td>{s.number}</td><td>{fmtDate(s.created_at, locale)}</td><td>{s.payment_method}</td><td>{money(s.total)}</td>
                        <td><Badge tone={statusTone(s.status)}>{t(statusKey(s.status))}</Badge></td>
                      </tr>
                    ))}</tbody>
                  </table>
                )
              ) : (
                view.detail.prescriptions.length === 0 ? <div className="empty">{t('common.empty')}</div> : (
                  <table className="table">
                    <thead><tr>
                      <th>{t('customers.number')}</th><th>{t('customers.doctor')}</th><th>{t('customers.issuedDate')}</th><th>{t('common.status')}</th>
                    </tr></thead>
                    <tbody>{view.detail.prescriptions.map((r) => (
                      <tr key={r.number}>
                        <td>{r.number}</td><td>{r.doctor}</td><td>{r.issued_date}</td>
                        <td><Badge tone={statusTone(r.status)}>{t(statusKey(r.status))}</Badge></td>
                      </tr>
                    ))}</tbody>
                  </table>
                )
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
