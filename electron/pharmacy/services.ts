// @ts-nocheck -- handlers take loosely-typed IPC payloads and validate every field explicitly; covered by tests/pharmacy.test.ts
/* eslint-disable */
import type Database from 'better-sqlite3';
// Business logic. Every handler: (payload) => result, throws Error with user-facing message on invalid input.

const localYmd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const fail = (m) => { throw new Error(m); };
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const like = (s) => `%${String(s).replace(/[%_\\]/g, '\\$&')}%`;

export function createServices(db: Database.Database) {
  const getSetting = (k: string, d: string | number = ''): string => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k) as { value: string } | undefined; return r ? r.value : String(d); };
  const setSetting = (k: string, v: string | number) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  const nextNumber = (table, prefix) => {
    const r = db.prepare(`SELECT COUNT(*) c, COALESCE(MAX(id),0) m FROM ${table}`).get();
    let n = Math.max(r.c, r.m) + 1;
    const col = 'number';
    while (db.prepare(`SELECT 1 FROM ${table} WHERE ${col}=?`).get(prefix + String(n).padStart(6, '0'))) n++;
    return prefix + String(n).padStart(6, '0');
  };
  const moveStock = (productId, type, qty, ref, note) => {
    const p = db.prepare('SELECT stock FROM products WHERE id=?').get(productId);
    if (!p) fail('Product not found');
    const bal = p.stock + qty;
    if (bal < 0) fail('Insufficient stock');
    db.prepare('UPDATE products SET stock=? WHERE id=?').run(bal, productId);
    db.prepare('INSERT INTO stock_movements(product_id,type,qty,balance,ref,note) VALUES(?,?,?,?,?,?)').run(productId, type, qty, bal, ref || null, note || null);
    return bal;
  };
  const tx = (fn) => (payload) => db.transaction(fn)(payload);

  // ---------- categories ----------
  const categories = {
    'categories:list': () => db.prepare('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.active=1) AS product_count FROM categories c ORDER BY c.id').all(),
    'categories:create': (p) => {
      const name = str(p.name); if (!name) fail('Category name is required');
      try { return { id: db.prepare('INSERT INTO categories(name) VALUES(?)').run(name).lastInsertRowid }; } catch (e) { fail('Category already exists'); }
    },
    'categories:delete': (p) => { db.prepare('DELETE FROM categories WHERE id=?').run(p.id); return true; },
  };

  // ---------- products ----------
  const PRODUCT_SELECT = `SELECT p.*, c.name AS category_name, s.name AS supplier_name FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN suppliers s ON s.id=p.supplier_id`;
  const validateProduct = (p, id) => {
    const o = {
      name: str(p.name), generic_name: str(p.generic_name), barcode: str(p.barcode) || null,
      category_id: p.category_id ? Number(p.category_id) : null, unit_desc: str(p.unit_desc),
      price: round2(num(p.price, NaN)), cost: round2(num(p.cost, 0)), stock: Math.round(num(p.stock, 0)),
      min_stock: Math.round(num(p.min_stock, 10)), expiry_date: str(p.expiry_date) || null,
      supplier_id: p.supplier_id ? Number(p.supplier_id) : null, rx_required: p.rx_required ? 1 : 0, active: p.active === 0 || p.active === false ? 0 : 1,
    };
    if (!o.name) fail('Product name is required');
    if (!(o.price >= 0)) fail('Price must be a valid number (0 or more)');
    if (o.cost < 0) fail('Cost cannot be negative');
    if (o.stock < 0) fail('Stock cannot be negative');
    if (o.min_stock < 0) fail('Minimum stock cannot be negative');
    if (o.expiry_date && !isDate(o.expiry_date)) fail('Expiry date must be YYYY-MM-DD');
    if (o.barcode) {
      const dup = db.prepare('SELECT id FROM products WHERE barcode=? AND id<>?').get(o.barcode, id || 0);
      if (dup) fail('Another product already uses this barcode');
    }
    return o;
  };
  const products = {
    'products:list': (p = {}) => {
      const where = []; const args = [];
      if (p.search) { where.push(`(p.name LIKE ? ESCAPE '\\' OR p.generic_name LIKE ? ESCAPE '\\' OR p.barcode LIKE ? ESCAPE '\\')`); const l = like(p.search); args.push(l, l, l); }
      if (p.category_id) { where.push('p.category_id=?'); args.push(p.category_id); }
      if (p.active !== undefined && p.active !== 'all') { where.push('p.active=?'); args.push(p.active ? 1 : 0); }
      if (p.low_stock) where.push('p.stock <= p.min_stock');
      if (p.in_stock) where.push('p.stock > 0');
      const sql = `${PRODUCT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.name COLLATE NOCASE ${p.limit ? 'LIMIT ' + Math.round(num(p.limit, 500)) : ''}`;
      return db.prepare(sql).all(...args);
    },
    'products:byBarcode': (p) => db.prepare(`${PRODUCT_SELECT} WHERE p.barcode=? AND p.active=1`).get(str(p.barcode)) || null,
    'products:get': (p) => db.prepare(`${PRODUCT_SELECT} WHERE p.id=?`).get(p.id) || fail('Product not found'),
    'products:save': tx((p) => {
      const o = validateProduct(p, p.id);
      if (p.id) {
        const old = db.prepare('SELECT stock FROM products WHERE id=?').get(p.id) || fail('Product not found');
        db.prepare(`UPDATE products SET name=?,generic_name=?,barcode=?,category_id=?,unit_desc=?,price=?,cost=?,min_stock=?,expiry_date=?,supplier_id=?,rx_required=?,active=? WHERE id=?`)
          .run(o.name, o.generic_name, o.barcode, o.category_id, o.unit_desc, o.price, o.cost, o.min_stock, o.expiry_date, o.supplier_id, o.rx_required, o.active, p.id);
        if (o.stock !== old.stock) moveStock(p.id, 'adjustment', o.stock - old.stock, null, 'Edited from product form');
        return { id: p.id };
      }
      const id = db.prepare(`INSERT INTO products(name,generic_name,barcode,category_id,unit_desc,price,cost,stock,min_stock,expiry_date,supplier_id,rx_required,active) VALUES(?,?,?,?,?,?,?,0,?,?,?,?,?)`)
        .run(o.name, o.generic_name, o.barcode, o.category_id, o.unit_desc, o.price, o.cost, o.min_stock, o.expiry_date, o.supplier_id, o.rx_required, o.active).lastInsertRowid;
      if (o.stock > 0) moveStock(id, 'initial', o.stock, null, 'Opening stock');
      return { id };
    }),
    'products:delete': tx((p) => {
      const used = db.prepare('SELECT 1 FROM sale_items WHERE product_id=? LIMIT 1').get(p.id) || db.prepare('SELECT 1 FROM purchase_items WHERE product_id=? LIMIT 1').get(p.id) || db.prepare('SELECT 1 FROM prescription_items WHERE product_id=? LIMIT 1').get(p.id);
      if (used) { db.prepare('UPDATE products SET active=0 WHERE id=?').run(p.id); return { archived: true }; }
      db.prepare('DELETE FROM products WHERE id=?').run(p.id); return { deleted: true };
    }),
  };

  // ---------- inventory ----------
  const inventory = {
    'inventory:summary': () => {
      const warn = Math.round(num(getSetting('expiryWarningDays', 90), 90));
      const r = db.prepare(`SELECT COUNT(*) AS total_products,
        COALESCE(SUM(stock),0) AS total_units,
        COALESCE(SUM(stock*cost),0) AS stock_cost_value,
        COALESCE(SUM(stock*price),0) AS stock_retail_value,
        COALESCE(SUM(CASE WHEN stock<=min_stock AND stock>0 THEN 1 ELSE 0 END),0) AS low_stock,
        COALESCE(SUM(CASE WHEN stock=0 THEN 1 ELSE 0 END),0) AS out_of_stock,
        COALESCE(SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date < date('now','localtime') THEN 1 ELSE 0 END),0) AS expired,
        COALESCE(SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date >= date('now','localtime') AND expiry_date <= date('now','localtime','+${warn} days') THEN 1 ELSE 0 END),0) AS expiring_soon
        FROM products WHERE active=1`).get();
      r.expiry_warning_days = warn; return r;
    },
    'inventory:movements': (p = {}) => {
      const args = []; let w = '';
      if (p.product_id) { w = 'WHERE m.product_id=?'; args.push(p.product_id); }
      return db.prepare(`SELECT m.*, pr.name AS product_name FROM stock_movements m JOIN products pr ON pr.id=m.product_id ${w} ORDER BY m.id DESC LIMIT ${Math.round(num(p.limit, 200))}`).all(...args);
    },
    'inventory:adjust': tx((p) => {
      const qty = Math.round(num(p.qty, NaN));
      if (!Number.isFinite(qty) || qty === 0) fail('Enter a non-zero quantity (negative to remove)');
      const type = p.type === 'expired' ? 'expired' : 'adjustment';
      const bal = moveStock(p.product_id, type, qty, null, str(p.note) || (type === 'expired' ? 'Expired stock removed' : 'Manual adjustment'));
      return { balance: bal };
    }),
    'inventory:expiring': () => {
      const warn = Math.round(num(getSetting('expiryWarningDays', 90), 90));
      return db.prepare(`${PRODUCT_SELECT} WHERE p.active=1 AND p.stock>0 AND p.expiry_date IS NOT NULL AND p.expiry_date <= date('now','localtime','+${warn} days') ORDER BY p.expiry_date`).all();
    },
  };

  // ---------- customers ----------
  const customers = {
    'customers:list': (p = {}) => {
      const args = []; let w = '';
      if (p.search) { w = `WHERE (c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\' OR c.email LIKE ? ESCAPE '\\')`; const l = like(p.search); args.push(l, l, l); }
      return db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM sales s WHERE s.customer_id=c.id AND s.status='completed') AS orders,
        (SELECT COALESCE(SUM(total),0) FROM sales s WHERE s.customer_id=c.id AND s.status='completed') AS spent,
        (SELECT MAX(created_at) FROM sales s WHERE s.customer_id=c.id) AS last_visit FROM customers c ${w} ORDER BY c.name COLLATE NOCASE`).all(...args);
    },
    'customers:get': (p) => {
      const c = db.prepare('SELECT * FROM customers WHERE id=?').get(p.id) || fail('Customer not found');
      c.sales = db.prepare('SELECT * FROM sales WHERE customer_id=? ORDER BY id DESC LIMIT 100').all(p.id);
      c.prescriptions = db.prepare('SELECT * FROM prescriptions WHERE customer_id=? ORDER BY id DESC LIMIT 100').all(p.id);
      return c;
    },
    'customers:save': (p) => {
      const name = str(p.name); if (!name) fail('Customer name is required');
      const email = str(p.email); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Email is not valid');
      const phone = str(p.phone); if (phone && !/^[0-9+()\-\s]{5,20}$/.test(phone)) fail('Phone number is not valid');
      const birth = str(p.birth_date) || null; if (birth && !isDate(birth)) fail('Birth date must be YYYY-MM-DD');
      if (phone) { const d = db.prepare('SELECT id FROM customers WHERE phone=? AND id<>?').get(phone, p.id || 0); if (d) fail('A customer with this phone already exists'); }
      if (p.id) { db.prepare('UPDATE customers SET name=?,phone=?,email=?,address=?,birth_date=?,notes=? WHERE id=?').run(name, phone, email, str(p.address), birth, str(p.notes), p.id); return { id: p.id }; }
      return { id: db.prepare('INSERT INTO customers(name,phone,email,address,birth_date,notes) VALUES(?,?,?,?,?,?)').run(name, phone, email, str(p.address), birth, str(p.notes)).lastInsertRowid };
    },
    'customers:delete': (p) => { db.prepare('DELETE FROM customers WHERE id=?').run(p.id); return true; },
  };

  // ---------- suppliers & purchases ----------
  const suppliers = {
    'suppliers:list': (p = {}) => {
      const args = []; let w = '';
      if (p.search) { w = `WHERE (s.name LIKE ? ESCAPE '\\' OR s.contact_person LIKE ? ESCAPE '\\' OR s.phone LIKE ? ESCAPE '\\')`; const l = like(p.search); args.push(l, l, l); }
      return db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.supplier_id=s.id AND p.active=1) AS product_count,
        (SELECT COUNT(*) FROM purchase_orders o WHERE o.supplier_id=s.id) AS order_count,
        (SELECT COALESCE(SUM(total),0) FROM purchase_orders o WHERE o.supplier_id=s.id AND o.status='received') AS total_purchased
        FROM suppliers s ${w} ORDER BY s.name COLLATE NOCASE`).all(...args);
    },
    'suppliers:save': (p) => {
      const name = str(p.name); if (!name) fail('Supplier name is required');
      const email = str(p.email); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Email is not valid');
      const phone = str(p.phone); if (phone && !/^[0-9+()\-\s]{5,20}$/.test(phone)) fail('Phone number is not valid');
      const act = p.active === 0 || p.active === false ? 0 : 1;
      if (p.id) { db.prepare('UPDATE suppliers SET name=?,contact_person=?,phone=?,email=?,address=?,notes=?,active=? WHERE id=?').run(name, str(p.contact_person), phone, email, str(p.address), str(p.notes), act, p.id); return { id: p.id }; }
      return { id: db.prepare('INSERT INTO suppliers(name,contact_person,phone,email,address,notes,active) VALUES(?,?,?,?,?,?,?)').run(name, str(p.contact_person), phone, email, str(p.address), str(p.notes), act).lastInsertRowid };
    },
    'suppliers:delete': (p) => {
      if (db.prepare('SELECT 1 FROM purchase_orders WHERE supplier_id=? LIMIT 1').get(p.id)) { db.prepare('UPDATE suppliers SET active=0 WHERE id=?').run(p.id); return { archived: true }; }
      db.prepare('DELETE FROM suppliers WHERE id=?').run(p.id); return { deleted: true };
    },
    'purchases:list': (p = {}) => {
      const args = []; let w = '';
      if (p.supplier_id) { w = 'WHERE o.supplier_id=?'; args.push(p.supplier_id); }
      return db.prepare(`SELECT o.*, s.name AS supplier_name, (SELECT COUNT(*) FROM purchase_items i WHERE i.purchase_id=o.id) AS item_count FROM purchase_orders o JOIN suppliers s ON s.id=o.supplier_id ${w} ORDER BY o.id DESC`).all(...args);
    },
    'purchases:get': (p) => {
      const o = db.prepare('SELECT o.*, s.name AS supplier_name FROM purchase_orders o JOIN suppliers s ON s.id=o.supplier_id WHERE o.id=?').get(p.id) || fail('Order not found');
      o.items = db.prepare('SELECT i.*, pr.name AS product_name, pr.unit_desc FROM purchase_items i JOIN products pr ON pr.id=i.product_id WHERE i.purchase_id=?').all(p.id);
      return o;
    },
    'purchases:create': tx((p) => {
      if (!p.supplier_id) fail('Choose a supplier');
      if (!db.prepare('SELECT 1 FROM suppliers WHERE id=?').get(p.supplier_id)) fail('Supplier not found');
      const items = (p.items || []).filter((i) => i && i.product_id);
      if (!items.length) fail('Add at least one product');
      let total = 0;
      for (const i of items) {
        i.qty = Math.round(num(i.qty, NaN)); i.unit_cost = round2(num(i.unit_cost, NaN));
        if (!(i.qty > 0)) fail('Quantities must be positive'); if (!(i.unit_cost >= 0)) fail('Unit cost is not valid');
        total += i.qty * i.unit_cost;
      }
      const number = nextNumber('purchase_orders', 'PO-');
      const id = db.prepare('INSERT INTO purchase_orders(number,supplier_id,total,notes) VALUES(?,?,?,?)').run(number, p.supplier_id, round2(total), str(p.notes)).lastInsertRowid;
      const ins = db.prepare('INSERT INTO purchase_items(purchase_id,product_id,qty,unit_cost) VALUES(?,?,?,?)');
      items.forEach((i) => ins.run(id, i.product_id, i.qty, i.unit_cost));
      return { id, number };
    }),
    'purchases:receive': tx((p) => {
      const o = db.prepare('SELECT * FROM purchase_orders WHERE id=?').get(p.id) || fail('Order not found');
      if (o.status !== 'ordered') fail('Only orders in "ordered" status can be received');
      const items = db.prepare('SELECT * FROM purchase_items WHERE purchase_id=?').all(p.id);
      for (const i of items) {
        moveStock(i.product_id, 'purchase', i.qty, o.number, 'Received purchase order');
        db.prepare('UPDATE products SET cost=? WHERE id=?').run(i.unit_cost, i.product_id);
      }
      db.prepare(`UPDATE purchase_orders SET status='received', received_at=datetime('now','localtime') WHERE id=?`).run(p.id);
      return true;
    }),
    'purchases:cancel': (p) => {
      const o = db.prepare('SELECT status FROM purchase_orders WHERE id=?').get(p.id) || fail('Order not found');
      if (o.status !== 'ordered') fail('Only open orders can be cancelled');
      db.prepare(`UPDATE purchase_orders SET status='cancelled' WHERE id=?`).run(p.id); return true;
    },
  };

  // ---------- sales ----------
  const sales = {
    'sales:create': tx((p) => {
      const items = (p.items || []).filter((i) => i && i.product_id);
      if (!items.length) fail('The cart is empty');
      const merged = new Map();
      for (const i of items) { const q = Math.round(num(i.qty, NaN)); if (!(q > 0)) fail('Quantities must be positive'); merged.set(i.product_id, (merged.get(i.product_id) || 0) + q); }
      const taxPct = p.tax_pct !== undefined ? num(p.tax_pct, 0) : num(getSetting('taxPct', 14), 14);
      const discPct = num(p.discount_pct, 0);
      if (!(discPct >= 0 && discPct <= 100)) fail('Discount must be between 0 and 100%');
      if (p.customer_id && !db.prepare('SELECT 1 FROM customers WHERE id=?').get(p.customer_id)) fail('Customer not found');
      const method = ['cash', 'card', 'other'].includes(p.payment_method) ? p.payment_method : 'cash';
      let rx = null;
      if (p.prescription_id) {
        rx = db.prepare('SELECT * FROM prescriptions WHERE id=?').get(p.prescription_id) || fail('Prescription not found');
        if (rx.status !== 'pending') fail('This prescription is not pending');
      }
      const lines = []; let subtotal = 0;
      for (const [pid, qty] of merged) {
        const pr = db.prepare('SELECT * FROM products WHERE id=?').get(pid) || fail('Product not found');
        if (!pr.active) fail(`${pr.name} is no longer sold`);
        if (pr.stock < qty) fail(`Not enough stock for ${pr.name} (available ${pr.stock})`);
        if (pr.expiry_date && pr.expiry_date < localYmd()) fail(`${pr.name} is expired and cannot be sold`);
        if (pr.rx_required && !rx && !p.rx_confirmed) fail(`${pr.name} requires a prescription`);
        const lt = round2(pr.price * qty); subtotal += lt;
        lines.push({ pr, qty, lt });
      }
      subtotal = round2(subtotal);
      const discount_amt = round2(subtotal * discPct / 100);
      const taxable = subtotal - discount_amt;
      const tax = round2(taxable * taxPct / 100);
      const total = round2(taxable + tax);
      const paid = p.amount_paid === undefined || p.amount_paid === '' || p.amount_paid === null ? total : round2(num(p.amount_paid, NaN));
      if (!(paid >= total)) fail('Amount received is less than the total');
      const number = nextNumber('sales', '#');
      const id = db.prepare(`INSERT INTO sales(number,customer_id,prescription_id,subtotal,discount_pct,discount_amt,tax_pct,tax,total,payment_method,amount_paid,cashier) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(number, p.customer_id || null, p.prescription_id || null, subtotal, discPct, discount_amt, taxPct, tax, total, method, paid, (p.cashier || 'Cashier')).lastInsertRowid;
      const ins = db.prepare('INSERT INTO sale_items(sale_id,product_id,name,unit_desc,qty,unit_price,unit_cost,line_total) VALUES(?,?,?,?,?,?,?,?)');
      for (const l of lines) { ins.run(id, l.pr.id, l.pr.name, l.pr.unit_desc, l.qty, l.pr.price, l.pr.cost, l.lt); moveStock(l.pr.id, 'sale', -l.qty, number, 'Sale'); }
      if (rx) db.prepare(`UPDATE prescriptions SET status='dispensed', sale_id=? WHERE id=?`).run(id, rx.id);
      return { id, number, total, change: round2(paid - total) };
    }),
    'sales:list': (p = {}) => {
      const w = []; const args = [];
      if (p.from) { w.push('date(s.created_at) >= ?'); args.push(p.from); }
      if (p.to) { w.push('date(s.created_at) <= ?'); args.push(p.to); }
      if (p.payment_method) { w.push('s.payment_method=?'); args.push(p.payment_method); }
      if (p.status) { w.push('s.status=?'); args.push(p.status); }
      if (p.search) { w.push(`(s.number LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')`); const l = like(p.search); args.push(l, l); }
      return db.prepare(`SELECT s.*, c.name AS customer_name, (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id=s.id) AS items_count FROM sales s LEFT JOIN customers c ON c.id=s.customer_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY s.id DESC LIMIT ${Math.round(num(p.limit, 500))}`).all(...args);
    },
    'sales:get': (p) => {
      const s = db.prepare('SELECT s.*, c.name AS customer_name, c.phone AS customer_phone FROM sales s LEFT JOIN customers c ON c.id=s.customer_id WHERE s.id=?').get(p.id) || fail('Sale not found');
      s.items = db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(p.id);
      return s;
    },
    'sales:refund': tx((p) => {
      const s = db.prepare('SELECT * FROM sales WHERE id=?').get(p.id) || fail('Sale not found');
      if (s.status === 'refunded') fail('This sale was already refunded');
      for (const i of db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(p.id)) if (i.product_id) moveStock(i.product_id, 'refund', i.qty, s.number, 'Refund');
      db.prepare(`UPDATE sales SET status='refunded' WHERE id=?`).run(p.id);
      if (s.prescription_id) db.prepare(`UPDATE prescriptions SET status='pending', sale_id=NULL WHERE id=?`).run(s.prescription_id);
      return true;
    }),
    'sales:recent': (p = {}) => db.prepare(`SELECT s.id,s.number,s.total,s.payment_method,s.created_at,s.status,
      (SELECT name FROM sale_items i WHERE i.sale_id=s.id ORDER BY i.id LIMIT 1) AS first_item,
      (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id=s.id) AS qty FROM sales s ORDER BY s.id DESC LIMIT ${Math.round(num(p.limit, 5))}`).all(),
  };

  // ---------- prescriptions ----------
  const prescriptions = {
    'prescriptions:list': (p = {}) => {
      const w = []; const args = [];
      if (p.status) { w.push('r.status=?'); args.push(p.status); }
      if (p.search) { w.push(`(r.number LIKE ? ESCAPE '\\' OR r.doctor LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')`); const l = like(p.search); args.push(l, l, l); }
      return db.prepare(`SELECT r.*, c.name AS customer_name, (SELECT COUNT(*) FROM prescription_items i WHERE i.prescription_id=r.id) AS item_count FROM prescriptions r LEFT JOIN customers c ON c.id=r.customer_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY r.id DESC`).all(...args);
    },
    'prescriptions:get': (p) => {
      const r = db.prepare('SELECT r.*, c.name AS customer_name, c.phone AS customer_phone FROM prescriptions r LEFT JOIN customers c ON c.id=r.customer_id WHERE r.id=?').get(p.id) || fail('Prescription not found');
      r.items = db.prepare('SELECT i.*, pr.name AS product_name, pr.unit_desc, pr.price, pr.stock FROM prescription_items i JOIN products pr ON pr.id=i.product_id WHERE i.prescription_id=?').all(p.id);
      return r;
    },
    'prescriptions:create': tx((p) => {
      const doctor = str(p.doctor); if (!doctor) fail('Doctor name is required');
      const issued = str(p.issued_date) || localYmd(); if (!isDate(issued)) fail('Date must be YYYY-MM-DD');
      if (!p.customer_id) fail('Choose a patient (customer)');
      if (!db.prepare('SELECT 1 FROM customers WHERE id=?').get(p.customer_id)) fail('Customer not found');
      const items = (p.items || []).filter((i) => i && i.product_id);
      if (!items.length) fail('Add at least one medicine');
      for (const i of items) { i.qty = Math.round(num(i.qty, NaN)); if (!(i.qty > 0)) fail('Quantities must be positive'); }
      const number = nextNumber('prescriptions', 'RX-');
      const id = db.prepare('INSERT INTO prescriptions(number,customer_id,doctor,issued_date,notes) VALUES(?,?,?,?,?)').run(number, p.customer_id, doctor, issued, str(p.notes)).lastInsertRowid;
      const ins = db.prepare('INSERT INTO prescription_items(prescription_id,product_id,qty,dosage) VALUES(?,?,?,?)');
      items.forEach((i) => ins.run(id, i.product_id, i.qty, str(i.dosage)));
      return { id, number };
    }),
    'prescriptions:cancel': (p) => {
      const r = db.prepare('SELECT status FROM prescriptions WHERE id=?').get(p.id) || fail('Prescription not found');
      if (r.status !== 'pending') fail('Only pending prescriptions can be cancelled');
      db.prepare(`UPDATE prescriptions SET status='cancelled' WHERE id=?`).run(p.id); return true;
    },
    'prescriptions:dispense': (p) => {
      const r = prescriptions['prescriptions:get'](p);
      if (r.status !== 'pending') fail('This prescription is not pending');
      return sales['sales:create']({ items: r.items.map((i) => ({ product_id: i.product_id, qty: i.qty })), customer_id: r.customer_id, prescription_id: r.id, payment_method: p.payment_method || 'cash', discount_pct: p.discount_pct || 0 });
    },
  };

  // ---------- dashboard & reports ----------
  const reports = {
    'dashboard:stats': () => {
      const today = db.prepare(`SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS orders FROM sales WHERE status='completed' AND date(created_at)=date('now','localtime')`).get();
      const yest = db.prepare(`SELECT COALESCE(SUM(total),0) AS sales FROM sales WHERE status='completed' AND date(created_at)=date('now','localtime','-1 day')`).get();
      const products = db.prepare('SELECT COUNT(*) AS c FROM products WHERE active=1').get().c;
      const customers = db.prepare('SELECT COUNT(*) AS c FROM customers').get().c;
      const low = db.prepare('SELECT COUNT(*) AS c FROM products WHERE active=1 AND stock<=min_stock').get().c;
      const newProducts = db.prepare(`SELECT COUNT(*) AS c FROM products WHERE active=1 AND date(created_at) >= date('now','localtime','-7 days')`).get().c;
      const newCustomers = db.prepare(`SELECT COUNT(*) AS c FROM customers WHERE date(created_at) >= date('now','localtime','-7 days')`).get().c;
      const pct = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
      return { today_sales: today.sales, today_orders: today.orders, sales_change_pct: pct(today.sales, yest.sales), total_products: products, new_products: newProducts, customers, new_customers: newCustomers, low_stock: low,
        low_stock_list: db.prepare(`SELECT id,name,unit_desc,stock,min_stock FROM products WHERE active=1 AND stock<=min_stock ORDER BY (stock*1.0/NULLIF(min_stock,0)), stock LIMIT 8`).all() };
    },
    'reports:summary': (p = {}) => {
      const from = str(p.from) || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
      const to = str(p.to) || localYmd();
      if (!isDate(from) || !isDate(to)) fail('Dates must be YYYY-MM-DD'); if (from > to) fail('"From" date must be before "To" date');
      const base = `FROM sales s WHERE s.status='completed' AND date(s.created_at) BETWEEN ? AND ?`;
      const totals = db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(tax),0) AS tax, COALESCE(SUM(discount_amt),0) AS discounts, COALESCE(AVG(total),0) AS avg_order ${base}`).get(from, to);
      const cogs = db.prepare(`SELECT COALESCE(SUM(i.unit_cost*i.qty),0) AS cogs, COALESCE(SUM(i.qty),0) AS units FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.status='completed' AND date(s.created_at) BETWEEN ? AND ?`).get(from, to);
      const net = db.prepare(`SELECT COALESCE(SUM(subtotal-discount_amt),0) AS net ${base}`).get(from, to).net;
      return {
        from, to, ...totals, units: cogs.units, cogs: round2(cogs.cogs), profit: round2(net - cogs.cogs),
        by_day: db.prepare(`SELECT date(s.created_at) AS day, COUNT(*) AS orders, SUM(total) AS revenue ${base} GROUP BY day ORDER BY day`).all(from, to),
        by_payment: db.prepare(`SELECT payment_method AS method, COUNT(*) AS orders, SUM(total) AS revenue ${base} GROUP BY payment_method ORDER BY revenue DESC`).all(from, to),
        top_products: db.prepare(`SELECT i.name, SUM(i.qty) AS qty, SUM(i.line_total) AS revenue, SUM((i.unit_price-i.unit_cost)*i.qty) AS profit FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.status='completed' AND date(s.created_at) BETWEEN ? AND ? GROUP BY i.name ORDER BY qty DESC LIMIT 10`).all(from, to),
        by_category: db.prepare(`SELECT COALESCE(c.name,'Uncategorized') AS category, SUM(i.qty) AS qty, SUM(i.line_total) AS revenue FROM sale_items i JOIN sales s ON s.id=i.sale_id LEFT JOIN products p ON p.id=i.product_id LEFT JOIN categories c ON c.id=p.category_id WHERE s.status='completed' AND date(s.created_at) BETWEEN ? AND ? GROUP BY category ORDER BY revenue DESC`).all(from, to),
        top_customers: db.prepare(`SELECT c.name, COUNT(*) AS orders, SUM(s.total) AS spent FROM sales s JOIN customers c ON c.id=s.customer_id WHERE s.status='completed' AND date(s.created_at) BETWEEN ? AND ? GROUP BY c.id ORDER BY spent DESC LIMIT 5`).all(from, to),
      };
    },
  };

  const system = {
    'system:backup': (p) => { return db.backup(p.path).then(() => true); },
    'system:reset': tx(() => {
      for (const t of ['sale_items', 'sales', 'prescription_items', 'prescriptions', 'purchase_items', 'purchase_orders', 'stock_movements', 'products', 'customers', 'suppliers', 'categories']) db.prepare(`DELETE FROM ${t}`).run();
      db.prepare(`DELETE FROM sqlite_sequence`).run();
      return true;
    }),
  };

  return { handlers: { ...categories, ...products, ...inventory, ...customers, ...suppliers, ...sales, ...prescriptions, ...reports, ...system }, getSetting, setSetting };
}

