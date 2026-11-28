import { useRef, useState } from 'react';
import type { ListQuery } from '../../shared/types';
import { call } from '../lib/api';
import { pharm, pageAll, pageFetcher, type SaleDetail, type SaleRow } from '../lib/pharm';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { fmt, useShop } from '../lib/currency';
import { Badge, DataTable, ExportButton, Icon, Modal, useToast, type Column } from '../ui';

const when = (s: string, locale: string) => { const d = new Date(s.replace(' ', 'T')); return isNaN(d.getTime()) ? s : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }); };

export default function Sales() {
  const { t, locale } = useI18n();
  const { hasRole } = useAuth();
  const toast = useToast();
  const shop = useShop();
  const money = (n: number) => fmt(shop.currency, n);
  const [reload, setReload] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState<SaleDetail | null>(null);
  const query = useRef<ListQuery>({});
  const filters = { from, to, payment_method: method, status };

  const columns: Column<SaleRow>[] = [
    { key: 'number', header: t('sales.number'), sortable: true, render: (r) => <b>{r.number}</b> },
    { key: 'created_at', header: t('common.date'), sortable: true, render: (r) => when(r.created_at, locale) },
    { key: 'customer_name', header: t('sales.customer'), sortable: true, render: (r) => r.customer_name ?? <span className="muted">{t('pos.walkIn')}</span> },
    { key: 'items_count', header: t('sales.items'), render: (r) => <span className="num">{r.items_count}</span> },
    { key: 'payment_method', header: t('pos.payment'), sortable: true, render: (r) => <span className={`pill ${r.payment_method}`}>{t(`pay.${r.payment_method}` as const)}</span> },
    { key: 'total', header: t('common.total'), sortable: true, render: (r) => <b className="num">{money(r.total)}</b> },
    { key: 'status', header: t('pos.status'), render: (r) => <Badge tone={r.status === 'completed' ? 'success' : 'danger'}>{t(r.status === 'completed' ? 'sales.completed' : 'sales.refunded')}</Badge> }
  ];

  const open = async (r: SaleRow) => { try { setDetail(await pharm<SaleDetail>('sales:get', { id: r.id })); } catch (e) { toast.push((e as Error).message, 'error'); } };
  const refund = async () => {
    if (!detail || !confirm(t('sales.refundConfirm'))) return;
    try { await pharm('sales:refund', { id: detail.id }); toast.push(t('sales.refundDone'), 'success'); setDetail(null); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const print = async () => { if (detail) try { await call('pharm:printSale', { id: detail.id, rtl: document.dir === 'rtl' }); } catch (e) { toast.push((e as Error).message, 'error'); } };
  const getExport = async () => ({
    title: t('sales.title'),
    columns: [{ key: 'number', label: t('sales.number') }, { key: 'created_at', label: t('common.date') }, { key: 'customer_name', label: t('sales.customer') }, { key: 'items_count', label: t('sales.items') }, { key: 'payment_method', label: t('pos.payment') }, { key: 'subtotal', label: t('pos.subtotal') }, { key: 'discount_amt', label: t('pos.discount') }, { key: 'tax', label: t('sales.tax') }, { key: 'total', label: t('common.total') }, { key: 'status', label: t('pos.status') }],
    rows: (await pageAll<SaleRow>('sales:page', { ...query.current, filters })) as unknown as Record<string, unknown>[]
  });

  return (
    <>
      <div className="page-head"><h1>{t('sales.title')}</h1><div className="toolbar"><ExportButton getData={getExport} /></div></div>
      <DataTable<SaleRow> columns={columns} fetch={pageFetcher<SaleRow>('sales:page')} reloadKey={reload} filters={filters} onQueryChange={(q) => { query.current = q; }}
        toolbar={<div className="filters">
          <label className="row-gap muted">{t('common.from')}<input className="input" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="row-gap muted">{t('common.to')}<input className="input" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)} aria-label={t('pos.payment')}>
            <option value="">{t('sales.anyPayment')}</option><option value="cash">{t('pay.cash')}</option><option value="card">{t('pay.card')}</option><option value="other">{t('pay.other')}</option>
          </select>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('pos.status')}>
            <option value="">{t('sales.anyStatus')}</option><option value="completed">{t('sales.completed')}</option><option value="refunded">{t('sales.refunded')}</option>
          </select>
        </div>}
        rowActions={(r) => <button className="btn sm" onClick={() => void open(r)}><Icon name="eye" size={14} />{t('common.view')}</button>} />
      {detail && (
        <Modal title={`${t('sales.sale')} ${detail.number}`} onClose={() => setDetail(null)}
          footer={<>
            {hasRole('admin', 'manager') && detail.status === 'completed' && <button className="btn danger" onClick={() => void refund()}>{t('sales.refund')}</button>}
            <button className="btn" onClick={() => void print()}><Icon name="print" size={16} />{t('common.print')}</button>
            <button className="btn primary" onClick={() => setDetail(null)}>{t('common.close')}</button></>}>
          <dl className="kv" style={{ marginBottom: 12 }}>
            <dt>{t('common.date')}</dt><dd>{when(detail.created_at, locale)}</dd>
            <dt>{t('sales.customer')}</dt><dd>{detail.customer_name ?? t('pos.walkIn')}</dd>
            <dt>{t('sales.cashier')}</dt><dd>{detail.cashier ?? '-'}</dd>
            <dt>{t('pos.payment')}</dt><dd>{t(`pay.${detail.payment_method}` as const)}</dd>
            <dt>{t('pos.status')}</dt><dd><Badge tone={detail.status === 'completed' ? 'success' : 'danger'}>{t(detail.status === 'completed' ? 'sales.completed' : 'sales.refunded')}</Badge></dd>
          </dl>
          <table className="table"><thead><tr><th>{t('pos.item')}</th><th className="right">{t('pos.qty')}</th><th className="right">{t('prod.price')}</th><th className="right">{t('common.total')}</th></tr></thead>
            <tbody>{detail.items.map((i) => <tr key={i.id}><td><b>{i.name}</b><div className="muted" style={{ fontSize: 11.5 }}>{i.unit_desc}</div></td><td className="right num">{i.qty}</td><td className="right num">{money(i.unit_price)}</td><td className="right num">{money(i.line_total)}</td></tr>)}</tbody></table>
          <dl className="kv" style={{ marginTop: 12, justifyContent: 'end' }}>
            <dt>{t('pos.subtotal')}</dt><dd className="num">{money(detail.subtotal)}</dd>
            {detail.discount_amt > 0 && <><dt>{t('pos.discount')} ({detail.discount_pct}%)</dt><dd className="num">-{money(detail.discount_amt)}</dd></>}
            <dt>{t('pos.tax', { n: detail.tax_pct })}</dt><dd className="num">{money(detail.tax)}</dd>
            <dt><b>{t('common.total')}</b></dt><dd className="num"><b>{money(detail.total)}</b></dd>
          </dl>
        </Modal>
      )}
    </>
  );
}
