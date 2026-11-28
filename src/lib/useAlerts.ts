import { useCallback, useEffect, useState } from 'react';
import { pharm } from './pharm';

export interface InventorySummary {
  total_products: number; total_units: number; stock_cost_value: number; stock_retail_value: number;
  low_stock: number; out_of_stock: number; expired: number; expiring_soon: number; expiry_warning_days: number;
}

/** Inventory alert counts for the bell (low stock, out of stock, expired, expiring). Refreshes every minute. */
export function useAlerts() {
  const [s, setS] = useState<InventorySummary | null>(null);
  const refresh = useCallback(() => { pharm<InventorySummary>('inventory:summary').then(setS).catch(() => undefined); }, []);
  useEffect(() => { refresh(); const h = setInterval(refresh, 60_000); return () => clearInterval(h); }, [refresh]);
  return { summary: s, refresh };
}
