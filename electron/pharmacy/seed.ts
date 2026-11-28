// @ts-nocheck -- demo data generator
/* eslint-disable */
import type Database from 'better-sqlite3';
// Demo seed data. Deterministic (seeded PRNG) so builds are reproducible.
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ts = (d) => `${ymd(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;

const CATEGORIES = ['Pain Relief', 'Antibiotics', 'Vitamins', 'Skin Care', 'Baby Care', 'Medical Devices', 'Digestive', 'Allergy', 'Cold & Flu'];
const SUPPLIERS = [
  ['Nile Pharma Distribution', 'Hassan Ali', '+20 100 555 0101', 'orders@nilepharma.example', 'Cairo, Nasr City'],
  ['Delta Medical Supplies', 'Mona Samir', '+20 102 555 0182', 'sales@deltamed.example', 'Mansoura, Delta'],
  ['Alex Health Wholesale', 'Karim Fouad', '+20 106 555 0144', 'info@alexhealth.example', 'Alexandria, Smouha'],
  ['Baby & Care Trading', 'Dina Adel', '+20 111 555 0120', 'hello@babycare.example', 'Giza, Dokki'],
  ['MedTech Devices Co.', 'Omar Nabil', '+20 109 555 0166', 'devices@medtech.example', 'Cairo, Maadi'],
];
// name, generic, category, unit_desc, price, cost, stock, min, supplier idx, rx, expiry months from now
const PRODUCTS = [
  ['Panadol', 'Paracetamol', 0, '500mg (20 Tablets)', 3.5, 2.2, 140, 30, 0, 0, 20],
  ['Amoxicillin', 'Amoxicillin', 1, '500mg (21 Capsules)', 4.2, 2.6, 3, 15, 0, 1, 14],
  ['Vitamin C', 'Ascorbic acid', 2, '1000mg (20 Tablets)', 2.8, 1.6, 85, 20, 2, 0, 18],
  ['Ibuprofen', 'Ibuprofen', 0, '400mg (20 Tablets)', 3.1, 1.9, 96, 25, 0, 0, 16],
  ['Cetirizine', 'Cetirizine HCl', 7, '10mg (30 Tablets)', 2.5, 1.4, 70, 20, 1, 0, 22],
  ['Omeprazole', 'Omeprazole', 6, '20mg (14 Capsules)', 4.5, 2.8, 10, 15, 1, 0, 12],
  ['Paracetamol', 'Paracetamol', 0, '500mg (20 Tablets)', 2.3, 1.3, 2, 30, 0, 0, 15],
  ['ORS', 'Oral rehydration salts', 6, '(10 Sachets)', 3.0, 1.8, 60, 20, 1, 0, 24],
  ['Dove Soap', '', 3, '(100g)', 1.9, 1.1, 120, 30, 3, 0, 36],
  ['Baby Lotion', '', 4, '(200ml)', 5.2, 3.3, 40, 10, 3, 0, 30],
  ['Vitamin D3', 'Cholecalciferol', 2, '1000IU (30 Softgels)', 6.5, 4.0, 5, 15, 2, 0, 20],
  ['Baby Diapers', '', 4, 'Size 3 (40 pcs)', 9.5, 6.8, 8, 15, 3, 0, 36],
  ['Azithromycin', 'Azithromycin', 1, '500mg (3 Tablets)', 7.8, 5.0, 33, 10, 0, 1, 13],
  ['Ciprofloxacin', 'Ciprofloxacin', 1, '500mg (10 Tablets)', 6.4, 4.1, 28, 10, 0, 1, 11],
  ['Augmentin', 'Amoxicillin/Clavulanate', 1, '1g (14 Tablets)', 11.2, 7.6, 24, 10, 0, 1, 10],
  ['Loratadine', 'Loratadine', 7, '10mg (10 Tablets)', 2.2, 1.2, 55, 15, 1, 0, 19],
  ['Cold Flu Max', '', 8, '(12 Sachets)', 4.8, 3.0, 45, 15, 2, 0, 9],
  ['Cough Syrup', 'Dextromethorphan', 8, '120ml', 3.9, 2.3, 38, 12, 2, 0, 14],
  ['Strepsils', 'Amylmetacresol', 8, '(24 Lozenges)', 3.4, 2.0, 66, 15, 2, 0, 25],
  ['Digital Thermometer', '', 5, 'Clinical', 8.9, 5.5, 18, 5, 4, 0, 60],
  ['Blood Pressure Monitor', '', 5, 'Upper arm', 34.0, 24.0, 7, 3, 4, 0, 60],
  ['Glucose Test Strips', '', 5, '(50 Strips)', 18.5, 13.0, 22, 8, 4, 0, 11],
  ['Face Mask', '', 5, '(50 pcs)', 2.9, 1.5, 150, 40, 4, 0, 40],
  ['Hand Sanitizer', 'Ethanol 70%', 3, '(250ml)', 2.6, 1.4, 72, 20, 3, 0, 30],
  ['Sunscreen SPF50', '', 3, '(75ml)', 12.5, 8.3, 26, 8, 3, 0, 18],
  ['Moisturizing Cream', '', 3, '(100g)', 7.4, 4.6, 31, 10, 3, 0, 24],
  ['Antacid Tablets', 'Calcium carbonate', 6, '(24 Chewable)', 2.1, 1.1, 90, 20, 1, 0, 21],
  ['Loperamide', 'Loperamide', 6, '2mg (12 Capsules)', 2.7, 1.5, 34, 10, 1, 0, 17],
  ['Multivitamin', '', 2, '(60 Tablets)', 9.8, 6.2, 44, 12, 2, 0, 23],
  ['Zinc 50mg', 'Zinc sulfate', 2, '50mg (30 Tablets)', 3.6, 2.1, 52, 15, 2, 0, 20],
  ['Omega 3', 'Fish oil', 2, '1000mg (60 Softgels)', 14.9, 9.7, 19, 8, 2, 0, 16],
  ['Metformin', 'Metformin HCl', 0, '500mg (50 Tablets)', 3.3, 1.9, 60, 20, 0, 1, 18],
  ['Atorvastatin', 'Atorvastatin', 0, '20mg (30 Tablets)', 8.6, 5.6, 36, 12, 0, 1, 15],
  ['Salbutamol Inhaler', 'Salbutamol', 7, '100mcg (200 doses)', 6.9, 4.4, 14, 6, 0, 1, 12],
  ['Eye Drops', 'Artificial tears', 3, '10ml', 4.4, 2.7, 27, 8, 3, 0, 8],
  ['Expired Demo Syrup', 'Demo', 8, '100ml', 2.0, 1.0, 4, 5, 2, 0, -2],
];
const CUSTOMERS = [
  ['Ahmed Mohamed', '+20 100 123 4401', 'ahmed.m@example.com', 'Cairo'], ['Sara Hassan', '+20 101 123 4402', 'sara.h@example.com', 'Giza'],
  ['Mahmoud Ibrahim', '+20 102 123 4403', '', 'Alexandria'], ['Nour El-Din', '+20 106 123 4404', 'nour@example.com', 'Cairo'],
  ['Laila Farouk', '+20 109 123 4405', '', 'Mansoura'], ['Youssef Adel', '+20 111 123 4406', 'youssef.a@example.com', 'Cairo'],
  ['Mariam Khaled', '+20 112 123 4407', '', 'Tanta'], ['Omar Said', '+20 115 123 4408', 'omar.s@example.com', 'Giza'],
  ['Hoda Mostafa', '+20 120 123 4409', '', 'Cairo'], ['Karim Nabil', '+20 122 123 4410', 'karim.n@example.com', 'Alexandria'],
  ['Dalia Samy', '+20 127 123 4411', '', 'Cairo'], ['Tarek Fathy', '+20 128 123 4412', '', 'Damietta'],
];
const DOCTORS = ['Dr. Hany Soliman', 'Dr. Reem Fawzy', 'Dr. Adel Barakat', 'Dr. Salma Gad'];

export function seedDemo(db: Database.Database, svc: { setSetting: (k: string, v: string) => void }) {
  const rnd = mulberry(20260428);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const now = new Date();
  const run = db.transaction(() => {
    const defaults = { companyName: 'MediPlus Pharmacy', currency: '$', taxPct: '14', expiryWarningDays: '90', receiptFooter: 'Thank you. Wishing you good health!', pharmacyPhone: '', pharmacyAddress: '' };
    for (const k of Object.keys(defaults)) svc.setSetting(k, defaults[k]);
    const catIds = CATEGORIES.map((n) => db.prepare('INSERT INTO categories(name) VALUES(?)').run(n).lastInsertRowid);
    const supIds = SUPPLIERS.map((s) => db.prepare('INSERT INTO suppliers(name,contact_person,phone,email,address) VALUES(?,?,?,?,?)').run(...s).lastInsertRowid);
    const prodIds = PRODUCTS.map((p, i) => {
      const exp = new Date(now.getFullYear(), now.getMonth() + p[10], 15);
      const id = db.prepare('INSERT INTO products(name,generic_name,barcode,category_id,unit_desc,price,cost,stock,min_stock,expiry_date,supplier_id,rx_required) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(p[0], p[1], String(6221000000000 + i * 137 + 11), catIds[p[2]], p[3], p[4], p[5], 0, p[7], ymd(exp), supIds[p[8]], p[9]).lastInsertRowid;
      return id;
    });
    // stock: start with opening stock = target + what will be sold in history
    const target = PRODUCTS.map((p) => p[6]);
    const custIds = CUSTOMERS.map((c, i) => db.prepare('INSERT INTO customers(name,phone,email,address,created_at) VALUES(?,?,?,?,?)').run(c[0], c[1], c[2], c[3], ts(new Date(now.getTime() - (60 - i * 4) * 86400000))).lastInsertRowid);
    // generate history sales (in memory), then set opening stock
    const history = [];
    for (let d = 29; d >= 0; d--) {
      const n = d === 0 ? 4 : 4 + Math.floor(rnd() * 6);
      for (let k = 0; k < n; k++) {
        const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, 9 + Math.floor(rnd() * 11), Math.floor(rnd() * 60));
        if (d === 0 && when > now) when.setHours(8, Math.floor(rnd() * 50));
        const lines = []; const m = 1 + Math.floor(rnd() * 4);
        for (let j = 0; j < m; j++) { const pi = Math.floor(rnd() * (PRODUCTS.length - 1)); if (!lines.find((l) => l.pi === pi) && !PRODUCTS[pi][9]) lines.push({ pi, qty: 1 + Math.floor(rnd() * 3) }); }
        if (!lines.length) lines.push({ pi: 0, qty: 1 });
        history.push({ when, lines, cust: rnd() < 0.45 ? pick(custIds) : null, method: pick(['cash', 'cash', 'card', 'card', 'other']) });
      }
    }
    const sold = new Array(PRODUCTS.length).fill(0);
    history.forEach((h) => h.lines.forEach((l) => (sold[l.pi] += l.qty)));
    PRODUCTS.forEach((p, i) => {
      const opening = target[i] + sold[i];
      db.prepare('UPDATE products SET stock=? WHERE id=?').run(opening, prodIds[i]);
      db.prepare(`INSERT INTO stock_movements(product_id,type,qty,balance,note,created_at) VALUES(?,?,?,?,?,?)`).run(prodIds[i], 'initial', opening, opening, 'Opening stock', ts(new Date(now.getTime() - 31 * 86400000)));
    });
    const taxPct = 14; let seq = 0;
    for (const h of history) {
      let subtotal = 0; const items = h.lines.map((l) => { const p = PRODUCTS[l.pi]; const lt = Math.round(p[4] * l.qty * 100) / 100; subtotal += lt; return { l, p, lt }; });
      subtotal = Math.round(subtotal * 100) / 100;
      const tax = Math.round(subtotal * taxPct) / 100; const total = Math.round((subtotal + tax) * 100) / 100;
      const number = '#' + String(++seq).padStart(6, '0');
      const sid = db.prepare(`INSERT INTO sales(number,customer_id,subtotal,discount_pct,discount_amt,tax_pct,tax,total,payment_method,amount_paid,cashier,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(number, h.cust, subtotal, 0, 0, taxPct, tax, total, h.method, total, 'Ahmed Mohamed', ts(h.when)).lastInsertRowid;
      for (const it of items) {
        db.prepare('INSERT INTO sale_items(sale_id,product_id,name,unit_desc,qty,unit_price,unit_cost,line_total) VALUES(?,?,?,?,?,?,?,?)').run(sid, prodIds[it.l.pi], it.p[0], it.p[3], it.l.qty, it.p[4], it.p[5], it.lt);
        const cur = db.prepare('SELECT stock FROM products WHERE id=?').get(prodIds[it.l.pi]).stock - it.l.qty;
        // stock already reflects final target; movement balance replays history
        db.prepare(`INSERT INTO stock_movements(product_id,type,qty,balance,ref,note,created_at) VALUES(?,?,?,?,?,?,?)`).run(prodIds[it.l.pi], 'sale', -it.l.qty, 0, number, 'Sale', ts(h.when));
      }
    }
    // fix movement balances by replay
    for (const pid of prodIds) {
      let bal = 0;
      for (const m of db.prepare('SELECT id,qty FROM stock_movements WHERE product_id=? ORDER BY created_at, id').all(pid)) { bal += m.qty; db.prepare('UPDATE stock_movements SET balance=? WHERE id=?').run(bal, m.id); }
    }
    // prescriptions
    const rxDefs = [[0, [[1, 1, '1 capsule every 8 hours for 7 days'], [0, 2, '1 tablet when needed']]], [3, [[12, 1, 'Once daily for 3 days'], [4, 1, 'At night']]], [5, [[31, 2, '1 tablet twice daily'], [32, 1, '1 tablet at night']]], [7, [[33, 1, '2 puffs when needed']]], [2, [[14, 1, '1 tablet every 12 hours for 7 days']]]];
    rxDefs.forEach(([ci, items], i) => {
      const issued = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (i * 2));
      const rid = db.prepare('INSERT INTO prescriptions(number,customer_id,doctor,issued_date,notes) VALUES(?,?,?,?,?)').run('RX-' + String(i + 1).padStart(6, '0'), custIds[ci], DOCTORS[i % DOCTORS.length], ymd(issued), '').lastInsertRowid;
      items.forEach(([pi, q, dos]) => db.prepare('INSERT INTO prescription_items(prescription_id,product_id,qty,dosage) VALUES(?,?,?,?)').run(rid, prodIds[pi], q, dos));
    });
    // purchase orders
    const po = (n, sup, status, items, daysAgo) => {
      const total = items.reduce((s, [pi, q, c]) => s + q * c, 0);
      const created = ts(new Date(now.getTime() - daysAgo * 86400000));
      const id = db.prepare('INSERT INTO purchase_orders(number,supplier_id,status,total,created_at,received_at) VALUES(?,?,?,?,?,?)').run(n, supIds[sup], status, Math.round(total * 100) / 100, created, status === 'received' ? created : null).lastInsertRowid;
      items.forEach(([pi, q, c]) => db.prepare('INSERT INTO purchase_items(purchase_id,product_id,qty,unit_cost) VALUES(?,?,?,?)').run(id, prodIds[pi], q, c));
    };
    po('PO-000001', 0, 'received', [[0, 100, 2.2], [3, 60, 1.9]], 20);
    po('PO-000002', 2, 'received', [[2, 80, 1.6], [10, 30, 4.0]], 12);
    po('PO-000003', 0, 'ordered', [[1, 60, 2.6], [6, 100, 1.3]], 1);
    po('PO-000004', 3, 'ordered', [[11, 40, 6.8]], 0);
  });
  run();
}

