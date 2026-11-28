import { useEffect, useState } from 'react';
import { call } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n, languages, type Lang } from '../i18n';
import { useTheme, type ThemeMode } from '../lib/theme';
import { SelectInput, TextInput, useToast } from '../ui';

export default function Settings() {
  const { t, lang, setLang } = useI18n();
  const { mode, setMode } = useTheme();
  const { hasRole, logout } = useAuth();
  const toast = useToast();
  const [s, setS] = useState({ companyName: '', currency: '$', receiptFooter: '', pharmacyPhone: '', pharmacyAddress: '', taxPct: '14', expiryWarningDays: '90' });
  const [version, setVersion] = useState('');
  useEffect(() => {
    void call<Record<string, string>>('settings:get').then((r) => setS((p) => ({ ...p, ...r })));
    void call<{ version: string }>('app:info').then((r) => setVersion(r.version));
  }, []);
  const saveCompany = async () => {
    const tax = Number(s.taxPct); const days = Number(s.expiryWarningDays);
    if (!s.companyName.trim()) { toast.push(t('common.required'), 'error'); return; }
    if (!(tax >= 0 && tax <= 100)) { toast.push(t('settings.taxInvalid'), 'error'); return; }
    if (!Number.isInteger(days) || days < 1 || days > 730) { toast.push(t('settings.daysInvalid'), 'error'); return; }
    try { await call('settings:set', s); toast.push(t('common.saved'), 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const wipe = async () => {
    if (!confirm(t('settings.clearConfirm'))) return;
    try { await call('pharm:systemReset'); toast.push(t('settings.cleared'), 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const loadDemo = async () => {
    try { await call('pharm:loadDemo'); toast.push(t('settings.demoLoaded'), 'success'); } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const backup = async () => {
    try { const p = await call<string | null>('backup:create'); if (p) toast.push(t('settings.backupDone', { path: p }), 'success'); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const restore = async () => {
    if (!confirm(t('settings.restoreConfirm'))) return;
    try { const p = await call<string | null>('backup:restore'); if (p) { toast.push(t('settings.restoreDone'), 'success'); await logout(); } }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <>
      <div className="page-head"><h1>{t('settings.title')}</h1></div>
      <div className="grid-2">
        <div className="card">
          <h3>{t('settings.language')} / {t('settings.theme')}</h3>
          <SelectInput label={t('settings.language')} value={lang} onChange={(e) => setLang(e.target.value as Lang)} options={languages.map((l) => ({ value: l.code, label: l.label }))} />
          <SelectInput label={t('settings.theme')} value={mode} onChange={(e) => setMode(e.target.value as ThemeMode)}
            options={[{ value: 'light', label: t('settings.light') }, { value: 'dark', label: t('settings.dark') }, { value: 'system', label: t('settings.system') }]} />
        </div>
        {hasRole('admin', 'manager') && (
          <div className="card">
            <h3>{t('settings.company')}</h3>
            <TextInput label={t('settings.companyName')} value={s.companyName} onChange={(e) => setS({ ...s, companyName: e.target.value })} />
            <TextInput label={t('settings.phone')} value={s.pharmacyPhone} onChange={(e) => setS({ ...s, pharmacyPhone: e.target.value })} />
            <TextInput label={t('settings.address')} value={s.pharmacyAddress} onChange={(e) => setS({ ...s, pharmacyAddress: e.target.value })} />
            <div className="form-grid">
              <TextInput label={t('settings.currency')} value={s.currency} maxLength={4} onChange={(e) => setS({ ...s, currency: e.target.value })} />
              <TextInput label={t('settings.taxPct')} type="number" min="0" max="100" step="0.5" value={s.taxPct} onChange={(e) => setS({ ...s, taxPct: e.target.value })} />
            </div>
            <TextInput label={t('settings.expiryDays')} type="number" min="1" max="730" value={s.expiryWarningDays} onChange={(e) => setS({ ...s, expiryWarningDays: e.target.value })} />
            <TextInput label={t('settings.receiptFooter')} value={s.receiptFooter} onChange={(e) => setS({ ...s, receiptFooter: e.target.value })} />
            <button className="btn primary" onClick={() => void saveCompany()}>{t('common.save')}</button>
          </div>
        )}
        {hasRole('admin') && (
          <div className="card">
            <h3>{t('settings.backup')}</h3>
            <p className="hint">{t('settings.backupHelp')}</p>
            <div className="row-gap">
              <button className="btn primary" onClick={() => void backup()}>{t('settings.backupNow')}</button>
              <button className="btn danger" onClick={() => void restore()}>{t('settings.restore')}</button>
            </div>
          </div>
        )}
        {hasRole('admin') && (
          <div className="card">
            <h3>{t('settings.data')}</h3>
            <p className="hint">{t('settings.dataHelp')}</p>
            <div className="row-gap">
              <button className="btn" onClick={() => void loadDemo()}>{t('settings.loadDemo')}</button>
              <button className="btn danger" onClick={() => void wipe()}>{t('settings.clearData')}</button>
            </div>
          </div>
        )}
        <div className="card"><h3>{t('settings.about')}</h3><p>{t('settings.version')}: {version}</p></div>
      </div>
    </>
  );
}
