import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import { useAlerts } from '../lib/useAlerts';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { TextInput } from './Form';
import { call } from '../lib/api';

export interface NavItem { to: string; label: Key; icon: IconName; roles?: ('admin' | 'manager' | 'user')[] }

export const NAV: NavItem[] = [
  { to: '/', label: 'nav.pos', icon: 'cart' },
  { to: '/sales', label: 'nav.sales', icon: 'sales' },
  { to: '/products', label: 'nav.products', icon: 'products' },
  { to: '/inventory', label: 'nav.inventory', icon: 'inventory', roles: ['admin', 'manager'] },
  { to: '/customers', label: 'nav.customers', icon: 'customers' },
  { to: '/prescriptions', label: 'nav.prescriptions', icon: 'prescriptions' },
  { to: '/suppliers', label: 'nav.suppliers', icon: 'suppliers', roles: ['admin', 'manager'] },
  { to: '/reports', label: 'nav.reports', icon: 'reports', roles: ['admin', 'manager'] },
  { to: '/users', label: 'nav.users', icon: 'users', roles: ['admin'] },
  { to: '/settings', label: 'nav.settings', icon: 'settings' }
];

function useOutside(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cb(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  });
  return ref;
}

export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3ddcff" /><stop offset="1" stopColor="#1d7bff" /></linearGradient></defs>
      <rect x="6" y="20" width="36" height="22" rx="6" fill="url(#lg)" />
      <path d="M24 8c2.6 0 4 1.9 4 4v8h-8v-8c0-2.1 1.4-4 4-4Z" fill="url(#lg)" />
      <path d="M31 12 38 6l3 3-6 8" fill="none" stroke="url(#lg)" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M24 26v10M19 31h10" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export function Sidebar() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  return (
    <aside className="sidebar">
      <div className="brand">
        <Logo />
        <div><div className="brand-name">Medi<b>Plus</b></div><div className="brand-sub">{t('app.subtitle')}</div></div>
      </div>
      <nav className="nav">
        {NAV.filter((n) => !n.roles || hasRole(...n.roles)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={n.icon} size={22} /><span>{t(n.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-card">
        <div className="side-card-ico"><Icon name="pill" size={22} /></div>
        <h4>{t('side.title')}</h4>
        <p>{t('side.text')}</p>
        <svg className="wave" viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 30 C30 10 60 45 100 28 S170 8 200 25 V50 H0Z" fill="#1d7bff" opacity=".55" />
          <path d="M0 38 C40 22 70 50 110 36 S170 22 200 34 V50 H0Z" fill="#38bdf8" opacity=".5" />
        </svg>
      </div>
    </aside>
  );
}

export function ChangePasswordModal({ onClose, forced }: { onClose: () => void; forced?: boolean }) {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const toast = useToast();
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const save = async () => {
    try { await call('auth:changePassword', { oldPassword, newPassword }); await refresh(); toast.push(t('common.saved'), 'success'); onClose(); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={t('auth.changeTitle')} onClose={forced ? () => undefined : onClose}
      footer={<>{!forced && <button className="btn" onClick={onClose}>{t('common.cancel')}</button>}<button className="btn primary" onClick={save}>{t('common.save')}</button></>}>
      {forced && <p className="hint">{t('auth.mustChange')}</p>}
      <TextInput label={t('auth.old')} type="password" value={oldPassword} onChange={(e) => setOld(e.target.value)} autoFocus />
      <TextInput label={t('auth.new')} type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} />
    </Modal>
  );
}

export interface LayoutCtx { query: string; submitRef: MutableRefObject<((q: string) => void) | null> }
export const useLayoutCtx = () => useOutletContext<LayoutCtx>();

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const h = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(h); }, []);
  return now;
}

export function Topbar({ query, setQuery, submitRef }: { query: string; setQuery: (q: string) => void; submitRef: MutableRefObject<((q: string) => void) | null> }) {
  const { t, locale } = useI18n();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const now = useClock();
  const { summary } = useAlerts();
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pw, setPw] = useState(false);
  const bellRef = useOutside(() => setBell(false));
  const menuRef = useOutside(() => setMenu(false));
  const alerts = summary ? [
    { n: summary.out_of_stock, label: t('alert.out'), to: '/products?stock=out', tone: 'danger' },
    { n: summary.low_stock, label: t('alert.low'), to: '/products?stock=low', tone: 'warning' },
    { n: summary.expired, label: t('alert.expired'), to: '/products?stock=expired', tone: 'danger' },
    { n: summary.expiring_soon, label: t('alert.expiring', { n: summary.expiry_warning_days }), to: '/products?stock=expiring', tone: 'warning' }
  ].filter((a) => a.n > 0) : [];
  const count = alerts.reduce((s, a) => s + a.n, 0);
  return (
    <header className="topbar">
      <div className="date-card">
        <div className="date-ico"><Icon name="calendar" size={20} /></div>
        <div><div className="d1">{now.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div><div className="d2">{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</div></div>
      </div>
      <form className="search" onSubmit={(e) => {
        e.preventDefault();
        if (loc.pathname === '/' && submitRef.current) submitRef.current(query);
        else nav(`/products?q=${encodeURIComponent(query)}`);
      }}>
        <Icon name="search" size={18} />
        <input placeholder={t('topbar.searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t('common.search')} />
        <Icon name="barcode" size={20} />
      </form>
      <div className="spacer" />
      <div className="menu-wrap" ref={bellRef}>
        <button className="icon-btn" onClick={() => setBell((b) => !b)} aria-label={t('topbar.notifications')}>
          <Icon name="bell" size={22} />{count > 0 && <span className="dot">{Math.min(count, 99)}</span>}
        </button>
        {bell && (
          <div className="menu" style={{ minWidth: 300 }}>
            <div className="menu-head">{t('topbar.notifications')}</div>
            {alerts.length === 0 && <div className="menu-head">{t('topbar.noNotifications')}</div>}
            {alerts.map((a) => (
              <button key={a.label} onClick={() => { setBell(false); nav(a.to); }}><span className={`badge ${a.tone}`}>{a.n}</span> {a.label}</button>
            ))}
          </div>
        )}
      </div>
      <div className="menu-wrap" ref={menuRef}>
        <button className="user-chip" onClick={() => setMenu((m) => !m)} aria-label="User menu">
          <span className="avatar"><Icon name="user" size={20} /></span>
          <span className="who"><b>{user?.name}</b><small>{user && t(`role.${user.role}` as Key)}</small></span>
          <Icon name="chevron" size={16} />
        </button>
        {menu && (
          <div className="menu">
            <div className="menu-head">{user?.name} · {user && t(`role.${user.role}` as Key)}</div>
            <button onClick={() => { setMenu(false); setPw(true); }}>{t('topbar.profile')}</button>
            <button onClick={() => void logout()}>{t('topbar.logout')}</button>
          </div>
        )}
      </div>
      {pw && <ChangePasswordModal onClose={() => setPw(false)} />}
    </header>
  );
}

export function AppLayout(): ReactNode {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const submitRef = useRef<((q: string) => void) | null>(null);
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar query={query} setQuery={setQuery} submitRef={submitRef} />
        <main className="content"><Outlet context={{ query, submitRef } satisfies LayoutCtx} /></main>
      </div>
      {user?.mustChangePassword && <ChangePasswordModal forced onClose={() => undefined} />}
    </div>
  );
}
