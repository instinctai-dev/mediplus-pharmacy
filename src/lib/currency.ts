import { useEffect, useState } from 'react';
import { call } from './api';

export interface Shop { currency: string; taxPct: number; companyName: string; expiryWarningDays: number }
let cached: Shop = { currency: '$', taxPct: 14, companyName: 'MediPlus Pharmacy', expiryWarningDays: 90 };

export const fmt = (cur: string, n: number) => `${cur}${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Shop settings (currency symbol, tax rate) loaded once per mount and cached. */
export function useShop(): Shop {
  const [shop, setShop] = useState(cached);
  useEffect(() => {
    void call<Record<string, string>>('settings:get').then((s) => {
      cached = { currency: s.currency ?? '$', taxPct: Number(s.taxPct ?? 14) || 0, companyName: s.companyName || 'MediPlus Pharmacy', expiryWarningDays: Number(s.expiryWarningDays ?? 90) || 90 };
      setShop(cached);
    }).catch(() => undefined);
  }, []);
  return shop;
}

/** Shop currency symbol from settings, e.g. useMoney()(12.5) -> "$12.50". */
export function useMoney(): (n: number) => string {
  const { currency } = useShop();
  return (n: number) => fmt(currency, n);
}

/** Local calendar date as YYYY-MM-DD (never toISOString, which shifts to UTC). */
export const localYmd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
