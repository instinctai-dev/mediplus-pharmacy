import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { call } from '../lib/api';
import { pharm, type Category, type Customer, type Product } from '../lib/pharm';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { fmt, useShop } from '../lib/currency';
import { Icon, Modal, ProductArt, useLayoutCtx, useToast, type IconName } from '../ui';

interface Stats { today_sales: number; today_orders: number; sales_change_pct: number | null; total_products: number; new_products: number; customers: number; new_customers: number; low_stock: number; low_stock_list: { id: number; name: string; unit_desc: string; stock: number; min_stock: number }[] }
interface Recent { id: number; number: string; total: number; payment_method: 'cash' | 'card' | 'other'; created_at: string; status: string; first_item: string | null; qty: number }
interface Line { product: Product; qty: number }
type Method = 'cash' | 'card' | 'other';

const todayYmd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const pct = (n: number, base: number) => (base > 0 ? Math.round((n / base) * 1000) / 10 : null);

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="delta flat">&nbsp;</span>;
  const up = v >= 0;
  return <span className={`delta ${v === 0 ? 'flat' : up ? 'up' : 'down'}`}><Icon name={up ? 'arrowUp' : 'arrowDown'} size={12} />{Math.abs(v)}%</span>;
}

function StatTile({ icon, tone, label, value, delta }: { icon: IconName; tone: string; label: string; value: string; delta: React.ReactNode }) {
  return (
    <div className="card stat">
      <div className={`ico ${tone}`}><Icon name={icon} size={22} /></div>
      <div><div className="label">{label}</div><div className="value">{value}</div>{delta}</div>
    </div>
  );
}

function BannerArt() {
  return (
    <svg className="art" viewBox="0 0 520 108" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="bt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#dfe9f5" /></linearGradient>
        <linearGradient id="sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4fb7ff" /><stop offset="1" stopColor="#1a6ef0" /></linearGradient>
      </defs>
      <circle cx="330" cy="40" r="90" fill="#fff" opacity=".25" />
      <rect x="280" y="14" width="88" height="94" rx="14" fill="url(#bt)" /><rect x="296" y="2" width="56" height="18" rx="5" fill="#f2f6fb" />
      <path d="M400 30h46v36c0 16-12 26-23 31-11-5-23-15-23-31V30Z" fill="url(#sh)" /><path d="M423 44v30M408 59h30" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <g transform="rotate(-24 232 82)"><rect x="186" y="70" width="64" height="26" rx="13" fill="#1a6ef0" /><rect x="218" y="70" width="32" height="26" rx="13" fill="#f4f7fb" /></g>
      <g transform="rotate(18 470 88)"><rect x="440" y="78" width="54" height="22" rx="11" fill="#e8504f" /><rect x="467" y="78" width="27" height="22" rx="11" fill="#f4f7fb" /></g>
      <ellipse cx="212" cy="102" rx="12" ry="6" fill="#ffb454" /><ellipse cx="508" cy="96" rx="10" ry="5" fill="#3ec28f" />
      <ellipse cx="250" cy="100" rx="12" ry="6" fill="#4fb7ff" />
    </svg>
  );
}

export default function POS() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const nav = useNavigate();
  const { hasRole } = useAuth();
  const { query, submitRef } = useLayoutCtx();
  const shop = useShop();
  const money = (n: number) => fmt(shop.currency, n);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cat, setCat] = useState<number | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [method, setMethod] = useState<Method>('cash');
  const [discount, setDiscount] = useState('0');
  const [customerId, setCustomerId] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: number; number: string; total: number; change: number } | null>(null);
  const [error, setError] = useState('');
  const chipsRef = useRef<HTMLDivElement>(null);
  const [nextNo, setNextNo] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, r, p, c, cu] = await Promise.all([
        pharm<Stats>('dashboard:stats'), pharm<Recent[]>('sales:recent', { limit: 4 }),
        pharm<Product[]>('products:list', { active: 1 }), pharm<Category[]>('categories:list'), pharm<Customer[]>('customers:list')
      ]);
      setStats(s); setRecent(r); setProducts(p); setCategories(c); setCustomers(cu);
      const last = await pharm<{ rows: { id: number }[] }>('sales:page', { pageSize: 1 });
      setNextNo(String((last.rows[0]?.id ?? 0) + 1).padStart(6, '0'));
    } catch (e) { toast.push((e as Error).message, 'error'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { void load(); }, [load]);

  const today = todayYmd();
  const isExpired = (p: Product) => !!p.expiry_date && p.expiry_date < today;
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => products.filter((p) =>
    (cat === null || p.category_id === cat) &&
    (!q || p.name.toLowerCase().includes(q) || (p.generic_name ?? '').toLowerCase().includes(q) || (p.barcode ?? '').includes(q))), [products, cat, q]);

  const addProduct = useCallback((p: Product) => {
    if (p.stock <= 0) { toast.push(t('pos.outOfStock', { name: p.name }), 'error'); return; }
    if (isExpired(p)) { toast.push(t('pos.expired', { name: p.name }), 'error'); return; }
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product.id === p.id);
      if (i >= 0) {
        if (ls[i].qty >= p.stock) { toast.push(t('pos.maxStock', { n: p.stock }), 'error'); return ls; }
        return ls.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...ls, { product: p, qty: 1 }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  useEffect(() => {
    submitRef.current = (text: string) => {
      const code = text.trim();
      if (!code) return;
      void pharm<Product | null>('products:byBarcode', { barcode: code }).then((p) => { if (p) { const full = products.find((x) => x.id === p.id) ?? p; addProduct(full); } else if (!shown.length) toast.push(t('pos.noMatch'), 'error'); });
    };
    return () => { submitRef.current = null; };
  }, [submitRef, products, addProduct, shown.length, toast, t]);

  const setQty = (id: number, qty: number) => setLines((ls) => ls.map((l) => (l.product.id === id ? { ...l, qty: Math.max(1, Math.min(l.product.stock, Math.round(qty) || 1)) } : l)));
  const remove = (id: number) => setLines((ls) => ls.filter((l) => l.product.id !== id));

  const subtotal = Math.round(lines.reduce((s, l) => s + l.product.price * l.qty, 0) * 100) / 100;
  const discPct = Math.min(100, Math.max(0, Number(discount) || 0));
  const discAmt = Math.round(subtotal * discPct) / 100;
  const tax = Math.round((subtotal - discAmt) * shop.taxPct) / 100;
  const total = Math.round((subtotal - discAmt + tax) * 100) / 100;

  const finish = async (amountPaid: number) => {
    const rxLines = lines.filter((l) => l.product.rx_required);
    if (rxLines.length && !confirm(t('pos.rxConfirm', { names: rxLines.map((l) => l.product.name).join(', ') }))) return;
    setBusy(true); setError('');
    try {
      const r = await pharm<{ id: number; number: string; total: number; change: number }>('sales:create', {
        items: lines.map((l) => ({ product_id: l.product.id, qty: l.qty })), payment_method: method, discount_pct: discPct, amount_paid: amountPaid,
        customer_id: customerId ? Number(customerId) : null, rx_confirmed: rxLines.length > 0
      });
      setDone(r); setPayOpen(false); setLines([]); setDiscount('0'); setCustomerId(''); void load();
    } catch (e) { setError((e as Error).message); toast.push((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };
  const complete = () => {
    if (!lines.length || busy) return;
    if (method === 'cash') { setReceived(total.toFixed(2)); setError(''); setPayOpen(true); } else void finish(total);
  };
  const completeRef = useRef(complete);
  completeRef.current = complete;
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'F10') { e.preventDefault(); completeRef.current(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  const printSale = async (id: number) => { try { await call('pharm:printSale', { id, rtl: document.dir === 'rtl' }); } catch (e) { toast.push((e as Error).message, 'error'); } };

  const scrollChips = () => chipsRef.current?.scrollBy({ left: 220, behavior: 'smooth' });
  const timeOf = (s: string) => { const d = new Date(s.replace(' ', 'T')); return isNaN(d.getTime()) ? s : d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }); };
  const recvNum = Number(received);

  return (
    <div className="pos">
      <div className="pos-main">
        <div className="pos-stats">
          <StatTile icon="cart" tone="success" label={t('pos.todaySales')} value={money(stats?.today_sales ?? 0)} delta={<Delta v={stats?.sales_change_pct ?? null} />} />
          <StatTile icon="box" tone="primary" label={t('pos.totalProducts')} value={(stats?.total_products ?? 0).toLocaleString(locale)} delta={stats ? <Delta v={pct(stats.new_products, stats.total_products - stats.new_products)} /> : null} />
          <StatTile icon="customers" tone="purple" label={t('pos.customers')} value={(stats?.customers ?? 0).toLocaleString(locale)} delta={stats ? <Delta v={pct(stats.new_customers, stats.customers - stats.new_customers)} /> : null} />
          <StatTile icon="alert" tone="danger" label={t('pos.lowStock')} value={(stats?.low_stock ?? 0).toLocaleString(locale)} delta={<span className="delta flat">{t('pos.needReorder')}</span>} />
        </div>
        <div className="banner">
          <div><h2>{t('pos.bannerTitle1')}<br />{t('pos.bannerTitle2')}</h2><p>{t('pos.bannerA')}<i>•</i>{t('pos.bannerB')}<i>•</i>{t('pos.bannerC')}</p></div>
          <BannerArt />
        </div>
        <div className="cat-row">
          <div className="chips" ref={chipsRef}>
            <button className={`chip ${cat === null ? 'active' : ''}`} onClick={() => setCat(null)}>{t('pos.allCategories')}</button>
            {categories.map((c) => <button key={c.id} className={`chip ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}>{c.name}</button>)}
          </div>
          <button className="cat-arrow" onClick={scrollChips} aria-label={t('pos.moreCategories')}><Icon name="chevronRight" size={18} /></button>
        </div>
        <div className="prod-grid">
          {shown.map((p) => (
            <div key={p.id} className="prod-card">
              {p.rx_required ? <span className="tag badge warning">Rx</span> : null}
              <div className="art"><ProductArt name={p.name} size={78} /></div>
              <div className="nm">{p.name}</div>
              <div className="ds">{p.unit_desc || '\u00a0'}</div>
              <div className="pr">{money(p.price)}</div>
              <button className="add" disabled={p.stock <= 0 || isExpired(p)} onClick={() => addProduct(p)}><Icon name="cart" size={15} />{p.stock <= 0 ? t('pos.soldOut') : isExpired(p) ? t('pos.expiredShort') : t('pos.add')}</button>
            </div>
          ))}
          {shown.length === 0 && <div className="empty" style={{ gridColumn: '1 / -1' }}>{t('pos.noMatch')}</div>}
        </div>
        <div className="pos-bottom">
          <div className="card mini">
            <h3>{t('pos.recentSales')} <a onClick={() => nav('/sales')}>{t('pos.viewAll')} ›</a></h3>
            <table className="mini-table"><thead><tr><th>{t('pos.time')}</th><th>{t('pos.item')}</th><th>{t('pos.qty')}</th><th>{t('pos.total')}</th><th>{t('pos.payment')}</th></tr></thead>
              <tbody>{recent.map((r) => (
                <tr key={r.id}><td>{timeOf(r.created_at)}</td><td>{r.first_item}</td><td>{r.qty}</td><td>{money(r.total)}</td><td><span className={`pill ${r.payment_method}`}>{t(`pay.${r.payment_method}` as const)}</span></td></tr>
              ))}</tbody></table>
          </div>
          <div className="card mini">
            <h3>{t('pos.lowStockTitle')} <a onClick={() => nav(hasRole('admin', 'manager') ? '/inventory' : '/products?stock=low')}>{t('pos.viewAll')} ›</a></h3>
            <table className="mini-table"><thead><tr><th>{t('pos.product')}</th><th>{t('pos.stock')}</th><th>{t('pos.status')}</th></tr></thead>
              <tbody>{(stats?.low_stock_list ?? []).slice(0, 5).map((r) => (
                <tr key={r.id}><td>{r.name}</td><td>{r.stock}</td><td><span className="pill low">{r.stock === 0 ? t('pos.out') : t('pos.low')}</span></td></tr>
              ))}</tbody></table>
          </div>
          <div className="scan-card">
            <div className="qr"><Icon name="qr" size={30} /></div>
            <h4>{t('pos.scanTitle')}</h4>
            <p>{t('pos.scanText')}</p>
          </div>
        </div>
      </div>

      <aside className="card cart">
        <div className="cart-head"><Icon name="sales" size={22} style={{ color: 'var(--primary)' }} />{t('pos.currentSale')}<span className="no">#{nextNo}</span><span className="new">{t('pos.new')}</span></div>
        <div className="cart-lines">
          {lines.length === 0 && <div className="cart-empty">{t('pos.cartEmpty')}</div>}
          {lines.map((l) => (
            <div key={l.product.id} className="cart-line">
              <div className="art"><ProductArt name={l.product.name} size={40} /></div>
              <div>
                <div className="nm">{l.product.name}</div>
                <div className="sub">{l.product.unit_desc}</div>
                <div className="stepper">
                  <button onClick={() => setQty(l.product.id, l.qty - 1)} disabled={l.qty <= 1} aria-label="-"><Icon name="minus" size={13} /></button>
                  <input value={l.qty} onChange={(e) => setQty(l.product.id, Number(e.target.value))} inputMode="numeric" aria-label={t('pos.qty')} />
                  <button onClick={() => setQty(l.product.id, l.qty + 1)} disabled={l.qty >= l.product.stock} aria-label="+"><Icon name="plus" size={13} /></button>
                </div>
              </div>
              <div><div className="pr">{money(l.product.price * l.qty)}</div><button className="rm" onClick={() => remove(l.product.id)} aria-label={t('common.delete')}><Icon name="trash" size={16} /></button></div>
            </div>
          ))}
        </div>
        <div className="pos-extra">
          <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label={t('pos.customer')}>
            <option value="">{t('pos.walkIn')}</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="cart-totals">
          <div className="row"><span className="muted">{t('pos.subtotal')}</span><b className="num">{money(subtotal)}</b></div>
          <div className="row"><span className="muted">{t('pos.discount')}</span>
            <span className="disc-in"><input type="number" min="0" max="100" step="0.5" value={discount} onChange={(e) => setDiscount(e.target.value)} aria-label={t('pos.discount')} /><span>%</span></span></div>
          <div className="row"><span className="muted">{t('pos.tax', { n: shop.taxPct })}</span><b className="num">{money(tax)}</b></div>
          <div className="row total"><span>{t('pos.total')}</span><span className="num">{money(total)}</span></div>
        </div>
        <div className="pay-grid">
          <button className={`pay-btn ${method === 'cash' ? 'active' : ''}`} onClick={() => setMethod('cash')}><Icon name="cash" size={20} />{t('pay.cash')}</button>
          <button className={`pay-btn ${method === 'card' ? 'active' : ''}`} onClick={() => setMethod('card')}><Icon name="card" size={20} />{t('pay.card')}</button>
          <button className={`pay-btn wide ${method === 'other' ? 'active' : ''}`} onClick={() => setMethod('other')}><Icon name="wallet" size={20} />{t('pay.otherLong')}</button>
        </div>
        <button className="complete" disabled={!lines.length || busy} onClick={complete}><Icon name="checkCircle" size={22} />{t('pos.complete')}<span className="k">F10</span></button>
      </aside>

      {payOpen && (
        <Modal title={t('pos.cashPayment')} onClose={() => setPayOpen(false)}
          footer={<><button className="btn" onClick={() => setPayOpen(false)}>{t('common.cancel')}</button>
            <button className="btn success" disabled={busy || !(recvNum >= total)} onClick={() => void finish(recvNum)}>{t('pos.confirmPayment')}</button></>}>
          <div className="kv" style={{ marginBottom: 12 }}><dt>{t('pos.total')}</dt><dd><b>{money(total)}</b></dd></div>
          <div className="field"><label>{t('pos.received')}</label>
            <input className="input" type="number" min="0" step="0.01" autoFocus value={received} onChange={(e) => setReceived(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && recvNum >= total) void finish(recvNum); }} />
            {error && <span className="err">{error}</span>}</div>
          <div className="chip-row" style={{ marginBottom: 12 }}>
            {[total, Math.ceil(total / 5) * 5, Math.ceil(total / 10) * 10, Math.ceil(total / 50) * 50, Math.ceil(total / 100) * 100].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4).map((v) => (
              <button key={v} className="chip" onClick={() => setReceived(v.toFixed(2))}>{money(v)}</button>))}
          </div>
          <div className="kv"><dt>{t('pos.change')}</dt><dd><b className="num">{money(Math.max(0, (recvNum || 0) - total))}</b></dd></div>
        </Modal>
      )}
      {done && (
        <Modal title={t('pos.saleDone')} onClose={() => setDone(null)}
          footer={<><button className="btn" onClick={() => void printSale(done.id)}><Icon name="print" size={16} />{t('pos.printReceipt')}</button><button className="btn primary" onClick={() => setDone(null)}>{t('pos.newSale')}</button></>}>
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <Icon name="checkCircle" size={48} style={{ color: 'var(--success)' }} />
            <h2 style={{ margin: '8px 0 2px' }}>{money(done.total)}</h2>
            <div className="muted">{done.number}</div>
            {done.change > 0 && <p>{t('pos.change')}: <b>{money(done.change)}</b></p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
