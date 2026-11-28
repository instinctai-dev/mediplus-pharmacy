import type Database from 'better-sqlite3';
import type { ListQuery, ListResult } from '../../shared/types';

interface Spec {
  select: string;
  from: string;
  /** Expressions searched with LIKE. */
  search?: string[];
  /** Allowed sort keys -> SQL expression. */
  sort: Record<string, string>;
  defaultSort: string;
  defaultDir?: 'asc' | 'desc';
  /** Allowed filter keys -> builder returning a SQL fragment and bound params (or null to skip). */
  filters?: Record<string, (v: string | number) => [string, unknown[]] | null>;
}

const like = (s: string) => `%${s.replace(/[%_\\]/g, '\\$&')}%`;

/** Server-side search / sort / filter / paging over a fixed join. Identifiers come from the Spec, values are bound. */
export function paged<T>(db: Database.Database, spec: Spec, q: ListQuery = {}): ListResult<T> {
  const pageSize = Math.min(Math.max(Number(q.pageSize) || 10, 1), 500);
  const page = Math.max(Number(q.page) || 1, 1);
  const where: string[] = [];
  const params: unknown[] = [];
  if (q.search?.trim() && spec.search?.length) {
    where.push('(' + spec.search.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ') + ')');
    spec.search.forEach(() => params.push(like(q.search!.trim())));
  }
  for (const [k, v] of Object.entries(q.filters ?? {})) {
    if (v === '' || v === null || v === undefined) continue;
    const f = spec.filters?.[k]?.(v);
    if (f) { where.push(f[0]); params.push(...f[1]); }
  }
  const sortExpr = (q.sort && spec.sort[q.sort]) || spec.sort[spec.defaultSort];
  const dir = (q.dir ?? spec.defaultDir ?? 'desc') === 'asc' ? 'ASC' : 'DESC';
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const total = (db.prepare(`SELECT COUNT(*) AS n ${spec.from}${w}`).get(...params) as { n: number }).n;
  const rows = db.prepare(`SELECT ${spec.select} ${spec.from}${w} ORDER BY ${sortExpr} ${dir}, 1 DESC LIMIT ? OFFSET ?`).all(...params, pageSize, (page - 1) * pageSize) as T[];
  return { rows, total, page, pageSize };
}

const eq = (col: string) => (v: string | number): [string, unknown[]] => [`${col} = ?`, [v]];
const dateFrom = (col: string) => (v: string | number): [string, unknown[]] => [`date(${col}) >= ?`, [v]];
const dateTo = (col: string) => (v: string | number): [string, unknown[]] => [`date(${col}) <= ?`, [v]];

export function createLists(db: Database.Database, getSetting: (k: string, d?: string | number) => string) {
  const warn = () => Math.max(1, Math.round(Number(getSetting('expiryWarningDays', 90)) || 90));
  return {
    'products:page': (q: ListQuery) => paged(db, {
      select: 'p.*, c.name AS category_name, s.name AS supplier_name',
      from: 'FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN suppliers s ON s.id=p.supplier_id',
      search: ['p.name', 'p.generic_name', 'p.barcode'],
      sort: { name: 'p.name COLLATE NOCASE', price: 'p.price', stock: 'p.stock', expiry_date: 'p.expiry_date', category_name: 'c.name', cost: 'p.cost', id: 'p.id' },
      defaultSort: 'name', defaultDir: 'asc',
      filters: {
        category_id: eq('p.category_id'), active: eq('p.active'), rx_required: eq('p.rx_required'), supplier_id: eq('p.supplier_id'),
        stock_status: (v) => {
          if (v === 'out') return ['p.stock = 0', []];
          if (v === 'low') return ['(p.stock > 0 AND p.stock <= p.min_stock)', []];
          if (v === 'lowOrOut') return ['p.stock <= p.min_stock', []];
          if (v === 'ok') return ['p.stock > p.min_stock', []];
          if (v === 'expired') return ["(p.expiry_date IS NOT NULL AND p.expiry_date < date('now','localtime'))", []];
          if (v === 'expiring') return [`(p.expiry_date IS NOT NULL AND p.expiry_date >= date('now','localtime') AND p.expiry_date <= date('now','localtime','+${warn()} days'))`, []];
          return null;
        }
      }
    }, q),
    'sales:page': (q: ListQuery) => paged(db, {
      select: "s.*, c.name AS customer_name, (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id=s.id) AS items_count",
      from: 'FROM sales s LEFT JOIN customers c ON c.id=s.customer_id',
      search: ['s.number', 'c.name', 's.cashier'],
      sort: { number: 's.id', created_at: 's.created_at', total: 's.total', customer_name: 'c.name', payment_method: 's.payment_method', id: 's.id' },
      defaultSort: 'created_at',
      filters: { payment_method: eq('s.payment_method'), status: eq('s.status'), from: dateFrom('s.created_at'), to: dateTo('s.created_at'), customer_id: eq('s.customer_id') }
    }, q),
    'customers:page': (q: ListQuery) => paged(db, {
      select: "c.*, (SELECT COUNT(*) FROM sales s WHERE s.customer_id=c.id AND s.status='completed') AS orders, (SELECT COALESCE(SUM(total),0) FROM sales s WHERE s.customer_id=c.id AND s.status='completed') AS spent, (SELECT MAX(created_at) FROM sales s WHERE s.customer_id=c.id) AS last_visit",
      from: 'FROM customers c',
      search: ['c.name', 'c.phone', 'c.email'],
      sort: { name: 'c.name COLLATE NOCASE', phone: 'c.phone', orders: 'orders', spent: 'spent', last_visit: 'last_visit', created_at: 'c.created_at', id: 'c.id' },
      defaultSort: 'name', defaultDir: 'asc'
    }, q),
    'suppliers:page': (q: ListQuery) => paged(db, {
      select: "s.*, (SELECT COUNT(*) FROM products p WHERE p.supplier_id=s.id AND p.active=1) AS product_count, (SELECT COUNT(*) FROM purchase_orders o WHERE o.supplier_id=s.id) AS order_count, (SELECT COALESCE(SUM(total),0) FROM purchase_orders o WHERE o.supplier_id=s.id AND o.status='received') AS total_purchased",
      from: 'FROM suppliers s',
      search: ['s.name', 's.contact_person', 's.phone', 's.email'],
      sort: { name: 's.name COLLATE NOCASE', contact_person: 's.contact_person', product_count: 'product_count', order_count: 'order_count', total_purchased: 'total_purchased', id: 's.id' },
      defaultSort: 'name', defaultDir: 'asc',
      filters: { active: eq('s.active') }
    }, q),
    'purchases:page': (q: ListQuery) => paged(db, {
      select: 'o.*, s.name AS supplier_name, (SELECT COUNT(*) FROM purchase_items i WHERE i.purchase_id=o.id) AS item_count',
      from: 'FROM purchase_orders o JOIN suppliers s ON s.id=o.supplier_id',
      search: ['o.number', 's.name'],
      sort: { number: 'o.id', supplier_name: 's.name', total: 'o.total', status: 'o.status', created_at: 'o.created_at', id: 'o.id' },
      defaultSort: 'created_at',
      filters: { status: eq('o.status'), supplier_id: eq('o.supplier_id') }
    }, q),
    'prescriptions:page': (q: ListQuery) => paged(db, {
      select: 'r.*, c.name AS customer_name, (SELECT COUNT(*) FROM prescription_items i WHERE i.prescription_id=r.id) AS item_count',
      from: 'FROM prescriptions r LEFT JOIN customers c ON c.id=r.customer_id',
      search: ['r.number', 'r.doctor', 'c.name'],
      sort: { number: 'r.id', customer_name: 'c.name', doctor: 'r.doctor', issued_date: 'r.issued_date', status: 'r.status', id: 'r.id' },
      defaultSort: 'issued_date',
      filters: { status: eq('r.status'), customer_id: eq('r.customer_id') }
    }, q),
    'inventory:page': (q: ListQuery) => paged(db, {
      select: 'm.*, p.name AS product_name, p.unit_desc AS unit_desc',
      from: 'FROM stock_movements m JOIN products p ON p.id=m.product_id',
      search: ['p.name', 'm.ref', 'm.note'],
      sort: { created_at: 'm.created_at', product_name: 'p.name', qty: 'm.qty', type: 'm.type', id: 'm.id' },
      defaultSort: 'id',
      filters: { type: eq('m.type'), product_id: eq('m.product_id'), from: dateFrom('m.created_at'), to: dateTo('m.created_at') }
    }, q)
  };
}
