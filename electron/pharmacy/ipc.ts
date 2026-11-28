import type Database from 'better-sqlite3';
import type { IpcMainInvokeEvent } from 'electron';
import type { Role, SessionUser, ListQuery } from '../../shared/types';
import { createServices } from './services';
import { createLists } from './lists';
import { seedDemo } from './seed';
import { saleReceiptHtml } from './receipt';
import { printHtml } from '../print';

type HandleFn = <A, R>(channel: string, fn: (arg: A, e: IpcMainInvokeEvent) => R | Promise<R>, opts?: { auth?: boolean; roles?: Role[] }) => void;

const ALL: Role[] = ['admin', 'manager', 'user'];
const MGR: Role[] = ['admin', 'manager'];
const ADMIN: Role[] = ['admin'];

/** Which roles may call each pharmacy handler. Anything not listed is denied (admin only). */
export const ROLES_BY_KEY: Record<string, Role[]> = {
  'products:list': ALL, 'products:page': ALL, 'products:get': ALL, 'products:byBarcode': ALL, 'products:save': MGR, 'products:delete': MGR,
  'categories:list': ALL, 'categories:create': MGR, 'categories:delete': MGR,
  'inventory:summary': ALL, 'inventory:page': MGR, 'inventory:movements': MGR, 'inventory:adjust': MGR, 'inventory:expiring': ALL,
  'customers:list': ALL, 'customers:page': ALL, 'customers:get': ALL, 'customers:save': ALL, 'customers:delete': MGR,
  'suppliers:list': MGR, 'suppliers:page': MGR, 'suppliers:save': MGR, 'suppliers:delete': MGR,
  'purchases:page': MGR, 'purchases:list': MGR, 'purchases:get': MGR, 'purchases:create': MGR, 'purchases:receive': MGR, 'purchases:cancel': MGR,
  'sales:create': ALL, 'sales:page': ALL, 'sales:list': ALL, 'sales:get': ALL, 'sales:recent': ALL, 'sales:refund': MGR,
  'prescriptions:list': ALL, 'prescriptions:page': ALL, 'prescriptions:get': ALL, 'prescriptions:create': ALL, 'prescriptions:cancel': ALL, 'prescriptions:dispense': ALL,
  'dashboard:stats': ALL, 'reports:summary': MGR,
  'system:reset': ADMIN
};

/** "products:page" -> "pharm:productsPage" (channel names must be letters only after the colon). */
export const channelName = (key: string) => {
  const [a, b] = key.split(':');
  return `pharm:${a}${b[0].toUpperCase()}${b.slice(1)}`;
};

export function createPharmacy(db: Database.Database) {
  const svc = createServices(db);
  const lists = createLists(db, svc.getSetting);
  const handlers: Record<string, (p: never) => unknown> = { ...svc.handlers, ...lists } as never;
  delete handlers['system:backup'];
  return { svc, handlers };
}

/** Seeds demo data once on a fresh database (the admin can wipe it in Settings). */
export function ensureDemoData(db: Database.Database): void {
  const { svc } = createPharmacy(db);
  const done = db.prepare("SELECT 1 FROM settings WHERE key='demoSeeded'").get();
  const n = (db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number }).n;
  if (done || n > 0) return;
  seedDemo(db, svc);
  svc.setSetting('demoSeeded', '1');
}

export function registerPharmacy(db: () => Database.Database, handle: HandleFn, getSession: () => SessionUser | null): void {
  let cached: { db: Database.Database; p: ReturnType<typeof createPharmacy> } | null = null;
  const get = () => {
    const d = db();
    if (!cached || cached.db !== d) cached = { db: d, p: createPharmacy(d) };
    return cached.p;
  };
  for (const key of Object.keys(createPharmacy(db()).handlers)) {
    const roles = ROLES_BY_KEY[key] ?? ADMIN;
    handle<Record<string, unknown> | ListQuery | undefined, unknown>(channelName(key), (payload) => {
      const s = getSession();
      const arg = key === 'sales:create' ? { ...(payload as object), cashier: s?.name } : payload;
      return (get().handlers[key] as (p: unknown) => unknown)(arg ?? {});
    }, { roles });
  }
  handle<{ id: number; silent?: boolean; rtl?: boolean }, boolean>('pharm:printSale', (a) => {
    const p = get();
    const sale = (p.handlers['sales:get'] as (x: unknown) => never)({ id: a.id }) as Parameters<typeof saleReceiptHtml>[0];
    const g = p.svc.getSetting;
    return printHtml(saleReceiptHtml(sale, { name: g('companyName', 'MediPlus Pharmacy'), phone: g('pharmacyPhone'), address: g('pharmacyAddress'), footer: g('receiptFooter'), currency: g('currency', '$') }, !!a.rtl), !!a.silent);
  }, { roles: ALL });
  handle<void, boolean>('pharm:loadDemo', () => {
    const p = get();
    if ((db().prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number }).n > 0) throw new Error('Demo data can only be loaded into an empty catalog');
    seedDemo(db(), p.svc);
    return true;
  }, { roles: ADMIN });
}
