import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en, { type Key } from './en';
import ar from './ar';

export type Lang = 'en' | 'ar';
const dicts: Record<Lang, Record<Key, string>> = { en, ar };
export const languages: { code: Lang; label: string }[] = [{ code: 'en', label: 'English' }, { code: 'ar', label: 'العربية' }];

interface I18n { lang: Lang; dir: 'ltr' | 'rtl'; locale: string; setLang: (l: Lang) => void; t: (k: Key, vars?: Record<string, string | number>) => string }
const Ctx = createContext<I18n>(null as never);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('lang') === 'ar' ? 'ar' : 'en'));
  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);
  const setLang = useCallback((l: Lang) => { localStorage.setItem('lang', l); setLangState(l); }, []);
  const t = useCallback((k: Key, vars?: Record<string, string | number>) => {
    let s = dicts[lang][k] ?? en[k] ?? k;
    if (vars) for (const [n, v] of Object.entries(vars)) s = s.replace(`{${n}}`, String(v));
    return s;
  }, [lang]);
  const value = useMemo(() => ({ lang, dir, locale: lang === 'ar' ? 'ar-EG' : 'en-US', setLang, t }), [lang, dir, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
export type { Key };
