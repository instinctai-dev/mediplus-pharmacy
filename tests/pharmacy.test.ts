import Database from 'better-sqlite3';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' }, ipcMain: { handle: () => undefined }, BrowserWindow: class {}, dialog: {}, shell: {} }));
import { runMigrations } from '../electron/db/migrations';
import { createPharmacy, channelName, ROLES_BY_KEY } from '../electron/pharmacy/ipc';
import { seedDemo } from '../electron/pharmacy/seed';

function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  const p = createPharmacy(db);
  seedDemo(db, p.svc);
  const h = p.handlers as unknown as Record<string, (a?: unknown) => any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  return { db, h, svc: p.svc };
}

describe('pharmacy services', () => {
  it('seeds demo data', () => {
    const { h } = setup();
    expect(h['products:page']({ pageSize: 100 }).total).toBeGreaterThan(30);
    expect(h['dashboard:stats']().total_products).toBeGreaterThan(30);
    expect(h['sales:page']({ pageSize: 5 }).rows.length).toBe(5);
  });
  it('sale decrements stock, validates and refunds', () => {
    const { h } = setup();
    const p = h['products:list']({ search: 'panadol' })[0];
    const r = h['sales:create']({ items: [{ product_id: p.id, qty: 2 }, { product_id: p.id, qty: 1 }], payment_method: 'cash', amount_paid: 50, discount_pct: 10 });
    expect(h['products:get']({ id: p.id }).stock).toBe(p.stock - 3);
    const sale = h['sales:get']({ id: r.id });
    expect(sale.subtotal).toBe(10.5);
    expect(sale.discount_amt).toBe(1.05);
    expect(sale.total).toBe(Math.round((10.5 - 1.05) * 1.14 * 100) / 100);
    expect(() => h['sales:create']({ items: [{ product_id: p.id, qty: 999999 }] })).toThrow(/stock/i);
    expect(() => h['sales:create']({ items: [{ product_id: p.id, qty: 1 }], amount_paid: 1 })).toThrow(/less than/i);
    expect(() => h['sales:create']({ items: [] })).toThrow();
    expect(() => h['sales:create']({ items: [{ product_id: p.id, qty: 1 }], discount_pct: 150 })).toThrow();
    h['sales:refund']({ id: r.id });
    expect(h['products:get']({ id: p.id }).stock).toBe(p.stock);
    expect(() => h['sales:refund']({ id: r.id })).toThrow(/already/);
  });
  it('prescription-only products need a prescription; dispensing works once', () => {
    const { h } = setup();
    const rx = h['products:list']({ search: 'Amoxicillin' })[0];
    expect(() => h['sales:create']({ items: [{ product_id: rx.id, qty: 1 }] })).toThrow(/prescription/);
    const pending = h['prescriptions:page']({ filters: { status: 'pending' } }).rows[0];
    h['prescriptions:dispense']({ id: pending.id });
    expect(h['prescriptions:get']({ id: pending.id }).status).toBe('dispensed');
    expect(() => h['prescriptions:dispense']({ id: pending.id })).toThrow();
  });
  it('purchase orders receive stock once; expired products cannot be sold', () => {
    const { h } = setup();
    const po = h['purchases:page']({ filters: { status: 'ordered' } }).rows[0];
    const items = h['purchases:get']({ id: po.id }).items;
    const before = h['products:get']({ id: items[0].product_id }).stock;
    h['purchases:receive']({ id: po.id });
    expect(h['products:get']({ id: items[0].product_id }).stock).toBe(before + items[0].qty);
    expect(() => h['purchases:receive']({ id: po.id })).toThrow();
    const exp = h['products:list']({ search: 'Expired Demo' })[0];
    expect(() => h['sales:create']({ items: [{ product_id: exp.id, qty: 1 }] })).toThrow(/expired/);
  });
  it('validates products, customers and barcode uniqueness', () => {
    const { h } = setup();
    expect(() => h['products:save']({ name: '', price: 1 })).toThrow();
    expect(() => h['products:save']({ name: 'x', price: -1 })).toThrow();
    const a = h['products:save']({ name: 'Test A', price: 2, barcode: 'ZZ1', stock: 5 });
    expect(() => h['products:save']({ name: 'Test B', price: 2, barcode: 'ZZ1' })).toThrow(/barcode/);
    expect(h['products:byBarcode']({ barcode: 'ZZ1' }).id).toBe(a.id);
    expect(h['products:get']({ id: a.id }).stock).toBe(5);
    expect(() => h['customers:save']({ name: 'a', email: 'bad' })).toThrow();
    expect(() => h['customers:save']({ name: '' })).toThrow();
  });
  it('reports and paging are consistent', () => {
    const { h } = setup();
    const r = h['reports:summary']();
    expect(r.orders).toBeGreaterThan(50);
    expect(Math.round(r.by_day.reduce((s: number, d: { revenue: number }) => s + d.revenue, 0) * 100) / 100).toBe(Math.round(r.revenue * 100) / 100);
    const p1 = h['products:page']({ page: 1, pageSize: 10, sort: 'price', dir: 'asc' });
    expect(p1.rows).toHaveLength(10);
    expect(p1.rows[0].price).toBeLessThanOrEqual(p1.rows[9].price);
    expect(h['products:page']({ search: 'Pana_ol' }).total).toBe(0);
    expect(h['products:page']({ search: 'Ethanol 70%' }).total).toBe(1);
    expect(h['products:page']({ filters: { stock_status: 'low' } }).rows.every((x: { stock: number; min_stock: number }) => x.stock <= x.min_stock)).toBe(true);
  });
  it('every handler has an explicit role and a valid channel name', () => {
    const { h } = setup();
    for (const k of Object.keys(h)) {
      expect(ROLES_BY_KEY[k], k).toBeDefined();
      expect(channelName(k)).toMatch(/^pharm:[A-Za-z]+$/);
    }
  });
});
