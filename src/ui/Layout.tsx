import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { TextInput } from './Form';
import { call } from '../lib/api';

export interface NavItem { to: string; label: Key; icon: string; roles?: ('admin' | 'manager' | 'user')[] }

/** Add your pages here. */
export const NAV: NavItem[] = [
  { to: '/', label: 'nav.dashboard', icon: '▦' },
  { to: '/items', label: 'nav.items', icon: '☰' },
  { to: '/users', label: 'nav.users', icon: '☺', roles: ['admin'] },
  { to: '/settings', label: 'nav.settings', icon: '⚙' }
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

export function Sidebar() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  return (
    <aside className="sidebar">
      <div className="brand"><span className="logo">D</span>{t('app.name')}</div>
      <nav className="nav">
        {NAV.filter((n) => !n.roles || hasRole(...n.roles)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <span>{n.icon}</span>{t(n.label)}
          </NavLink>
        ))}
      </nav>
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

export function Topbar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pw, setPw] = useState(false);
  const bellRef = useOutside(() => setBell(false));
  const menuRef = useOutside(() => setMenu(false));
  return (
    <header className="topbar">
      <form className="search" onSubmit={(e) => { e.preventDefault(); nav(`/items?q=${encodeURIComponent(q)}`); }}>
        <input className="input" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="spacer" />
      <div className="menu-wrap" ref={bellRef}>
        <button className="icon-btn" onClick={() => setBell((b) => !b)} aria-label={t('topbar.notifications')}>
          🔔{toast.history.length > 0 && <span className="dot">{Math.min(toast.history.length, 9)}</span>}
        </button>
        {bell && (
          <div className="menu" style={{ minWidth: 280 }}>
            <div className="menu-head">{t('topbar.notifications')}</div>
            {toast.history.length === 0 && <div className="menu-head">{t('topbar.noNotifications')}</div>}
            {toast.history.slice(0, 8).map((h) => <div key={h.id} className="menu-item">{h.text}</div>)}
            {toast.history.length > 0 && <button onClick={toast.clearHistory}>{t('topbar.clear')}</button>}
          </div>
        )}
      </div>
      <div className="menu-wrap" ref={menuRef}>
        <button className="avatar" onClick={() => setMenu((m) => !m)} aria-label="User menu">{user?.name.slice(0, 1).toUpperCase()}</button>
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
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar />
        <main className="content"><Outlet /></main>
      </div>
      {user?.mustChangePassword && <ChangePasswordModal forced onClose={() => undefined} />}
    </div>
  );
}
