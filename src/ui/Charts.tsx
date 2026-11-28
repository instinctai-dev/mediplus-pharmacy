export interface Datum { label: string; value: number }
const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
const Legend = ({ data }: { data: Datum[] }) => (
  <div className="legend">{data.map((d, i) => <span key={d.label}><i style={{ background: COLORS[i % COLORS.length] }} />{d.label} ({d.value})</span>)}</div>
);

export function DonutChart({ data, size = 180 }: { data: Datum[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 60, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div>
      <svg className="chart" viewBox="0 0 160 160" style={{ maxWidth: size, display: 'block', margin: '0 auto' }} role="img">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="22" />
        {total > 0 && data.map((d, i) => {
          const len = (d.value / total) * c;
          const el = <circle key={d.label} cx="80" cy="80" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="22"
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 80 80)" />;
          offset += len;
          return el;
        })}
        <text x="80" y="85" textAnchor="middle" style={{ fontSize: 20, fontWeight: 700, fill: 'var(--text)' }}>{total}</text>
      </svg>
      <Legend data={data} />
    </div>
  );
}

const W = 420, H = 200, PAD = { l: 34, r: 10, t: 10, b: 28 };
function scale(data: Datum[]) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  return { max, ticks, y: (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - v / max) };
}
const Grid = ({ ticks, y }: { ticks: number[]; y: (v: number) => number }) => (
  <>{ticks.map((t) => (<g key={t}><line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--border)" /><text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{t}</text></g>))}</>
);

export function BarChart({ data }: { data: Datum[] }) {
  const { max, ticks, y } = scale(data);
  const bw = (W - PAD.l - PAD.r) / Math.max(1, data.length);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      <Grid ticks={ticks} y={y} />
      {data.map((d, i) => {
        const h = (H - PAD.t - PAD.b) * (d.value / max);
        const x = PAD.l + i * bw + bw * 0.18;
        return (<g key={d.label + i}><rect x={x} y={H - PAD.b - h} width={bw * 0.64} height={h} rx="4" fill={COLORS[0]} />
          <text x={x + bw * 0.32} y={H - 10} textAnchor="middle">{d.label.length > 9 ? d.label.slice(0, 8) + '…' : d.label}</text></g>);
      })}
    </svg>
  );
}

export function LineChart({ data }: { data: Datum[] }) {
  const { ticks, y } = scale(data);
  const step = (W - PAD.l - PAD.r) / Math.max(1, data.length - 1);
  const pts = data.map((d, i) => [PAD.l + (data.length === 1 ? (W - PAD.l - PAD.r) / 2 : i * step), y(d.value)] as const);
  const path = pts.map(([x, yy], i) => `${i ? 'L' : 'M'}${x},${yy}`).join(' ');
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      <Grid ticks={ticks} y={y} />
      {pts.length > 0 && <path d={`${path} L${pts[pts.length - 1][0]},${H - PAD.b} L${pts[0][0]},${H - PAD.b} Z`} fill="var(--primary-soft)" opacity=".7" />}
      <path d={path} fill="none" stroke={COLORS[0]} strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map(([x, yy], i) => (<g key={i}><circle cx={x} cy={yy} r="3.5" fill={COLORS[0]} />
        <text x={x} y={H - 10} textAnchor="middle">{data[i].label.length > 9 ? data[i].label.slice(0, 8) + '…' : data[i].label}</text></g>))}
    </svg>
  );
}
