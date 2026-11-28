import { call } from './api';
import type { ListQuery, ListResult } from '../../shared/types';

/** Calls a pharmacy handler by its key, e.g. pharm('products:page', query) -> channel "pharm:productsPage". */
export function pharm<T = unknown>(key: string, payload?: unknown): Promise<T> {
  const [a, b] = key.split(':');
  return call<T>(`pharm:${a}${b[0].toUpperCase()}${b.slice(1)}`, payload ?? {});
}

/** DataTable-compatible fetcher for a `*:page` handler, with fixed extra filters merged in. */
export const pageFetcher = <T,>(key: string) => (q: ListQuery) => pharm<ListResult<T>>(key, q);

/** Fetches every row of a `*:page` handler (for export). */
export async function pageAll<T>(key: string, query: ListQuery = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page++) {
    const r = await pharm<ListResult<T>>(key, { ...query, page, pageSize: 500 });
    out.push(...r.rows);
    if (out.length >= r.total || r.rows.length === 0) return out;
  }
}

export interface Product {
  id: number; name: string; generic_name: string | null; barcode: string | null; category_id: number | null; category_name: string | null;
  unit_desc: string | null; price: number; cost: number; stock: number; min_stock: number; expiry_date: string | null;
  supplier_id: number | null; supplier_name: string | null; rx_required: number; active: number; created_at: string;
}
export interface Category { id: number; name: string; product_count: number }
export interface Customer { id: number; name: string; phone: string | null; email: string | null; address: string | null; birth_date: string | null; notes: string | null; created_at: string; orders: number; spent: number; last_visit: string | null }
export interface Supplier { id: number; name: string; contact_person: string | null; phone: string | null; email: string | null; address: string | null; notes: string | null; active: number; product_count: number; order_count: number; total_purchased: number }
export interface SaleRow { id: number; number: string; customer_id: number | null; customer_name: string | null; subtotal: number; discount_pct: number; discount_amt: number; tax_pct: number; tax: number; total: number; payment_method: 'cash' | 'card' | 'other'; amount_paid: number; status: 'completed' | 'refunded'; cashier: string | null; created_at: string; items_count: number }
export interface SaleItem { id: number; name: string; unit_desc: string | null; qty: number; unit_price: number; line_total: number }
export interface SaleDetail extends SaleRow { items: SaleItem[]; customer_phone: string | null }
