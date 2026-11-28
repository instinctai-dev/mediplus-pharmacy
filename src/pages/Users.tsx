import { useCallback, useEffect, useState } from 'react';
import type { Role } from '../../shared/types';
import { ROLES } from '../../shared/types';
import { call } from '../lib/api';
import { useI18n, type Key } from '../i18n';
import { Badge, ExportButton, Modal, SelectInput, TextInput, useToast } from '../ui';

interface U { id: number; username: string; name: string; role: Role; active: number; created_at: string }
const blank = { username: '', name: '', role: 'user' as Role, password: '' };

export default function Users() {
  const { t } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState<U[]>([]);
  const [edit, setEdit] = useState<{ id?: number; form: typeof blank } | null>(null);
  const load = useCallback(() => { void call<U[]>('users:list').then(setRows).catch((e) => toast.push((e as Error).message, 'error')); }, [toast]);
  useEffect(load, [load]);
  const save = async () => {
    if (!edit) return;
    try {
      if (edit.id) await call('users:update', { id: edit.id, name: edit.form.name, role: edit.form.role, password: edit.form.password || undefined });
      else await call('users:create', edit.form);
      toast.push(t('common.saved'), 'success'); setEdit(null); load();
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const toggle = async (u: U) => {
    try { await call('users:update', { id: u.id, active: !u.active }); load(); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const set = (k: keyof typeof blank, v: string) => setEdit((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));
  return (
    <>
      <div className="page-head">
        <h1>{t('users.title')}</h1>
        <div className="toolbar">
          <ExportButton getData={() => ({ title: t('users.title'), columns: [{ key: 'username', label: t('users.username') }, { key: 'name', label: t('users.name') }, { key: 'role', label: t('users.role') }], rows: rows as unknown as Record<string, unknown>[] })} />
          <button className="btn primary" onClick={() => setEdit({ form: blank })}>+ {t('users.new')}</button>
        </div>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>{t('users.username')}</th><th>{t('users.name')}</th><th>{t('users.role')}</th><th>{t('common.status')}</th><th style={{ textAlign: 'end' }}>{t('common.actions')}</th></tr></thead>
          <tbody>{rows.map((u) => (
            <tr key={u.id}>
              <td>{u.username}</td><td>{u.name}</td><td><Badge tone="primary">{t(`role.${u.role}` as Key)}</Badge></td>
              <td><Badge tone={u.active ? 'success' : 'neutral'}>{t(u.active ? 'common.active' : 'common.inactive')}</Badge></td>
              <td className="actions"><div className="row-gap" style={{ justifyContent: 'flex-end' }}>
                <button className="btn sm" onClick={() => setEdit({ id: u.id, form: { username: u.username, name: u.name, role: u.role, password: '' } })}>{t('common.edit')}</button>
                <button className="btn sm" onClick={() => void toggle(u)}>{u.active ? t('common.inactive') : t('common.active')}</button>
              </div></td>
            </tr>))}</tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? t('common.edit') : t('users.new')} onClose={() => setEdit(null)}
          footer={<><button className="btn" onClick={() => setEdit(null)}>{t('common.cancel')}</button><button className="btn primary" onClick={() => void save()}>{t('common.save')}</button></>}>
          <TextInput label={t('users.username')} value={edit.form.username} disabled={!!edit.id} onChange={(e) => set('username', e.target.value)} />
          <TextInput label={t('users.name')} value={edit.form.name} onChange={(e) => set('name', e.target.value)} />
          <SelectInput label={t('users.role')} value={edit.form.role} onChange={(e) => set('role', e.target.value)} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}` as Key) }))} />
          <TextInput label={edit.id ? t('users.resetPw') : t('auth.password')} type="password" value={edit.form.password} onChange={(e) => set('password', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
