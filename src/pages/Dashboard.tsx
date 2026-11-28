import { useEffect, useState } from 'react';
import { entity } from '../lib/api';
import { useI18n } from '../i18n';
import { fmtMoney, fmtNumber } from '../lib/format';
import { BarChart, DonutChart, LineChart, StatCard, ExportButton, type Datum } from '../ui';

interface Item extends Record<string, unknown> { id: number; name: string; category: string; price: number; stock: number; status: string }
const items = entity<Item>('items');

export default function Dashboard() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<Item[]>([]);
  useEffect(() => { void items.all().then(setRows); }, []);
  const active = rows.filter((r) => r.status === 'active').length;
  const low = rows.filter((r) => r.stock < 10).length;
  const value = rows.reduce((s, r) => s + r.price * r.stock, 0);
  const byCat = Object.entries(rows.reduce<Record<string, number>>((m, r) => ((m[r.category] = (m[r.category] ?? 0) + 1), m), {})).map(([label, v]): Datum => ({ label, value: v }));
  const byStatus: Datum[] = [{ label: t('common.active'), value: active }, { label: t('common.inactive'), value: rows.length - active }];
  const stock: Datum[] = rows.slice(0, 8).map((r) => ({ label: r.name, value: r.stock }));
  return (
    <>
      <div className="page-head">
        <h1>{t('dash.title')}</h1>
        <ExportButton getData={() => ({
          title: t('dash.title'),
          columns: [{ key: 'metric', label: 'Metric' }, { key: 'value', label: 'Value' }],
          rows: [
            { metric: t('dash.totalItems'), value: rows.length }, { metric: t('dash.activeItems'), value: active },
            { metric: t('dash.lowStock'), value: low }, { metric: t('dash.stockValue'), value: value }
          ]
        })} />
      </div>
      <div className="stats">
        <StatCard label={t('dash.totalItems')} value={fmtNumber(rows.length, locale)} icon="☰" />
        <StatCard label={t('dash.activeItems')} value={fmtNumber(active, locale)} icon="✓" tone="success" />
        <StatCard label={t('dash.lowStock')} value={fmtNumber(low, locale)} icon="!" tone="warning" />
        <StatCard label={t('dash.stockValue')} value={fmtMoney(value, locale)} icon="$" tone="danger" />
      </div>
      <div className="grid-2">
        <div className="card"><h3>{t('dash.byCategory')}</h3><DonutChart data={byCat} /></div>
        <div className="card"><h3>{t('dash.byStatus')}</h3><BarChart data={byStatus} /></div>
        <div className="card"><h3>{t('dash.stockTrend')}</h3><LineChart data={stock} /></div>
      </div>
    </>
  );
}
