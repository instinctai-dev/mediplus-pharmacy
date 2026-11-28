import { useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { localYmd, useMoney } from '../lib/currency';
import { fmtNumber } from '../lib/format';
import { pharm } from '../lib/pharm';
import { BarChart, DonutChart, ExportButton, Icon, LineChart, StatCard, TextInput, useToast, type Datum, type ExportPayload } from '../ui';

type Preset = 'today' | 'last7' | 'last30' | 'thisMonth' | 'custom';
type DatePreset = Exclude<Preset, 'custom'>;

interface Range { preset: Preset; from: string; to: string }
interface ReportSummary {
  from: string; to: string; orders: number; revenue: number; tax: number; discounts: number;
  avg_order: number; units: number; cogs: number; profit: number;
  by_day: { day: string; orders: number; revenue: number }[];
  by_payment: { method: string; orders: number; revenue: number }[];
  top_products: { name: string; qty: number; revenue: number; profit: number }[];
  by_category: { category: string; qty: number; revenue: number }[];
  top_customers: { name: string; orders: number; spent: number }[];
}
interface InventorySummary {
  total_products: number; total_units: number; stock_cost_value: number; stock_retail_value: number;
  low_stock: number; out_of_stock: number; expired: number; expiring_soon: number;
}
interface ReportColumn<T> { key: string; label: string; render: (row: T) => ReactNode }

const presetKeys: Preset[] = ['today', 'last7', 'last30', 'thisMonth', 'custom'];

function rangeFor(preset: DatePreset): { from: string; to: string } {
  const today = new Date();
  const to = localYmd(today);
  if (preset === 'thisMonth') return { from: localYmd(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  if (preset === 'today') return { from: to, to };
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - (preset === 'last7' ? 6 : 29));
  return { from: localYmd(start), to };
}

function ReportTable<T>({ columns, rows }: { columns: ReportColumn<T>[]; rows: T[] }) {
  const { t } = useI18n();
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.key}>{c.render(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <div className="empty">{t('common.empty')}</div>}
    </>
  );
}

export default function Reports() {
  const { t, locale } = useI18n();
  const { push: pushToast } = useToast();
  const money = useMoney();
  const [range, setRange] = useState<Range>(() => ({ preset: 'last30', ...rangeFor('last30') }));
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [inventory, setInventory] = useState<InventorySummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!range.from || !range.to || range.from > range.to) {
      setError(t('reports.invalidRange'));
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    void pharm<ReportSummary>('reports:summary', { from: range.from, to: range.to })
      .then((r) => { if (alive) { setSummary(r); setError(''); } })
      .catch((e: unknown) => {
        if (!alive) return;
        const message = (e as Error).message;
        setError(message);
        pushToast(message, 'error');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [range.from, range.to, t, pushToast]);

  useEffect(() => {
    let alive = true;
    void pharm<InventorySummary>('inventory:summary')
      .then((r) => { if (alive) setInventory(r); })
      .catch((e: unknown) => { if (alive) pushToast((e as Error).message, 'error'); });
    return () => { alive = false; };
  }, [pushToast]);

  const choosePreset = (preset: Preset) => {
    setError('');
    if (preset === 'custom') setRange((r) => ({ ...r, preset }));
    else setRange({ preset, ...rangeFor(preset) });
  };
  const changeDate = (key: 'from' | 'to', value: string) => {
    setError('');
    setRange((r) => key === 'from'
      ? { ...r, from: value, preset: 'custom' }
      : { ...r, to: value, preset: 'custom' });
  };

  const daily = summary?.by_day ?? [];
  const products = summary?.top_products ?? [];
  const customers = summary?.top_customers ?? [];
  const revenueData: Datum[] = daily.map((d) => ({ label: d.day.slice(5), value: Math.round(d.revenue) }));
  const productData: Datum[] = products.map((p) => ({ label: p.name, value: p.qty }));
  const categoryData: Datum[] = (summary?.by_category ?? []).map((c) => ({ label: c.category, value: Math.round(c.revenue) }));
  const paymentData: Datum[] = (summary?.by_payment ?? []).map((p) => ({
    label: p.method === 'cash' ? t('reports.payment.cash') : p.method === 'card' ? t('reports.payment.card') : t('reports.payment.other'),
    value: p.orders
  }));

  const getDailyExport = (): ExportPayload => ({
    title: t('reports.dailySales'),
    columns: [
      { key: 'day', label: t('reports.day') }, { key: 'orders', label: t('reports.orders') }, { key: 'revenue', label: t('reports.revenue') }
    ],
    rows: daily.map((r) => ({ day: r.day, orders: r.orders, revenue: r.revenue }))
  });
  const getProductsExport = (): ExportPayload => ({
    title: t('reports.topProducts'),
    columns: [
      { key: 'name', label: t('reports.product') }, { key: 'qty', label: t('reports.qty') },
      { key: 'revenue', label: t('reports.revenue') }, { key: 'profit', label: t('reports.profit') }
    ],
    rows: products.map((r) => ({ name: r.name, qty: r.qty, revenue: r.revenue, profit: r.profit }))
  });

  const loadingValue = t('common.loading');
  return (
    <>
      <div className="page-head">
        <h1>{t('reports.title')}</h1>
        <div className="toolbar">
          <span className="hint">{t('reports.dailySales')}</span>
          <ExportButton getData={getDailyExport} />
          <span className="hint">{t('reports.topProducts')}</span>
          <ExportButton getData={getProductsExport} />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row-gap" style={{ justifyContent: 'space-between' }}>
          <div className="chip-row">
            {presetKeys.map((preset) => (
              <button key={preset} type="button" className={range.preset === preset ? 'chip active' : 'chip'} onClick={() => choosePreset(preset)}>
                {t(`reports.range.${preset}`)}
              </button>
            ))}
          </div>
          <div className="filters">
            <TextInput label={t('reports.from')} type="date" value={range.from} onChange={(e) => changeDate('from', e.target.value)} />
            <TextInput label={t('reports.to')} type="date" value={range.to} onChange={(e) => changeDate('to', e.target.value)} />
          </div>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>{t('reports.period', { from: range.from, to: range.to })}</div>
        {error && <div className="err" style={{ marginTop: 8 }}>{error}</div>}
        {loading && <div className="hint" style={{ marginTop: 4 }}>{t('common.loading')}</div>}
      </div>

      <div className="stats">
        <StatCard label={t('reports.revenue')} value={summary ? money(summary.revenue) : loadingValue} icon={<Icon name="dollar" size={18} />} />
        <StatCard label={t('reports.orders')} value={summary ? fmtNumber(summary.orders, locale) : loadingValue} icon={<Icon name="sales" size={18} />} tone="success" />
        <StatCard label={t('reports.units')} value={summary ? fmtNumber(summary.units, locale) : loadingValue} icon={<Icon name="products" size={18} />} />
        <StatCard label={t('reports.avgOrder')} value={summary ? money(summary.avg_order) : loadingValue} icon={<Icon name="trend" size={18} />} tone="warning" />
        <StatCard label={t('reports.grossProfit')} value={summary ? money(summary.profit) : loadingValue} icon={<Icon name="checkCircle" size={18} />} tone="success" />
        <StatCard label={t('reports.tax')} value={summary ? money(summary.tax) : loadingValue} icon={<Icon name="wallet" size={18} />} tone="danger" />
      </div>

      <div className="grid-2">
        <div className="card"><h3>{t('reports.revenueByDay')}</h3><LineChart data={revenueData} /></div>
        <div className="card"><h3>{t('reports.topProducts')}</h3><BarChart data={productData} /></div>
        <div className="card"><h3>{t('reports.revenueByCategory')}</h3><DonutChart data={categoryData} /></div>
        <div className="card"><h3>{t('reports.ordersByPayment')}</h3><DonutChart data={paymentData} /></div>
        <div className="card">
          <h3>{t('reports.inventorySnapshot')}</h3>
          {inventory ? (
            <dl className="kv">
              <dt>{t('reports.stockCost')}</dt><dd className="num">{money(inventory.stock_cost_value)}</dd>
              <dt>{t('reports.retailValue')}</dt><dd className="num">{money(inventory.stock_retail_value)}</dd>
              <dt>{t('reports.totalUnits')}</dt><dd className="num">{fmtNumber(inventory.total_units, locale)}</dd>
              <dt>{t('reports.lowStock')}</dt><dd className="num">{fmtNumber(inventory.low_stock, locale)}</dd>
              <dt>{t('reports.outOfStock')}</dt><dd className="num">{fmtNumber(inventory.out_of_stock, locale)}</dd>
              <dt>{t('reports.expired')}</dt><dd className="num">{fmtNumber(inventory.expired, locale)}</dd>
              <dt>{t('reports.expiringSoon')}</dt><dd className="num">{fmtNumber(inventory.expiring_soon, locale)}</dd>
            </dl>
          ) : <div className="empty">{t('common.loading')}</div>}
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>{t('reports.topProducts')}</h3>
          <ReportTable rows={products} columns={[
            { key: 'name', label: t('reports.product'), render: (r) => r.name },
            { key: 'qty', label: t('reports.qty'), render: (r) => fmtNumber(r.qty, locale) },
            { key: 'revenue', label: t('reports.revenue'), render: (r) => money(r.revenue) },
            { key: 'profit', label: t('reports.profit'), render: (r) => money(r.profit) }
          ]} />
        </div>
        <div className="card">
          <h3>{t('reports.topCustomers')}</h3>
          <ReportTable rows={customers} columns={[
            { key: 'name', label: t('reports.customer'), render: (r) => r.name },
            { key: 'orders', label: t('reports.orders'), render: (r) => fmtNumber(r.orders, locale) },
            { key: 'spent', label: t('reports.spent'), render: (r) => money(r.spent) }
          ]} />
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>{t('reports.dailySales')}</h3>
        <ReportTable rows={daily} columns={[
          { key: 'day', label: t('reports.day'), render: (r) => r.day },
          { key: 'orders', label: t('reports.orders'), render: (r) => fmtNumber(r.orders, locale) },
          { key: 'revenue', label: t('reports.revenue'), render: (r) => money(r.revenue) }
        ]} />
      </div>
    </>
  );
}
