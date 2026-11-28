import { esc } from '../receipt';

interface SaleLike {
  number: string; created_at: string; subtotal: number; discount_pct: number; discount_amt: number; tax_pct: number; tax: number; total: number;
  payment_method: string; amount_paid: number; cashier?: string | null; customer_name?: string | null; status: string;
  items: { name: string; unit_desc?: string | null; qty: number; unit_price: number; line_total: number }[];
}

export function saleReceiptHtml(s: SaleLike, shop: { name: string; phone?: string; address?: string; footer?: string; currency: string }, rtl = false): string {
  const m = (n: number) => `${shop.currency}${Number(n).toFixed(2)}`;
  const rows = s.items.map((i) => `<tr><td>${esc(i.name)}${i.unit_desc ? `<br><small>${esc(i.unit_desc)}</small>` : ''}</td><td class="c">${esc(i.qty)}</td><td class="n">${m(i.line_total)}</td></tr>`).join('');
  return `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
@page { size: 80mm auto; margin: 4mm; }
body { font: 12px/1.4 Tahoma, Arial, sans-serif; width: 72mm; margin: 0; color: #000; }
h1 { font-size: 16px; text-align: center; margin: 0; } p { margin: 2px 0; } .c { text-align: center; } .ctr { text-align: center; }
table { width: 100%; border-collapse: collapse; margin-top: 8px; } td, th { padding: 2px 0; border-bottom: 1px dashed #999; text-align: start; vertical-align: top; }
td.n, th.n { text-align: end; white-space: nowrap; } small { color: #555; } .tot td { font-weight: bold; font-size: 14px; border-bottom: 0; }
</style></head><body>
<h1>${esc(shop.name)}</h1>${shop.address ? `<p class="ctr">${esc(shop.address)}</p>` : ''}${shop.phone ? `<p class="ctr">${esc(shop.phone)}</p>` : ''}
<p class="ctr">${esc(s.number)} &middot; ${esc(s.created_at)}</p>
${s.customer_name ? `<p class="ctr">${esc(s.customer_name)}</p>` : ''}${s.status === 'refunded' ? '<p class="ctr"><b>REFUNDED</b></p>' : ''}
<table><tr><th>Item</th><th class="c">Qty</th><th class="n">Total</th></tr>${rows}
<tr><td colspan="2">Subtotal</td><td class="n">${m(s.subtotal)}</td></tr>
${s.discount_amt > 0 ? `<tr><td colspan="2">Discount (${esc(s.discount_pct)}%)</td><td class="n">-${m(s.discount_amt)}</td></tr>` : ''}
<tr><td colspan="2">Tax (${esc(s.tax_pct)}%)</td><td class="n">${m(s.tax)}</td></tr>
<tr class="tot"><td colspan="2">TOTAL</td><td class="n">${m(s.total)}</td></tr>
<tr><td colspan="2">Paid (${esc(s.payment_method)})</td><td class="n">${m(s.amount_paid)}</td></tr>
${s.amount_paid > s.total ? `<tr><td colspan="2">Change</td><td class="n">${m(s.amount_paid - s.total)}</td></tr>` : ''}</table>
${s.cashier ? `<p class="ctr">Cashier: ${esc(s.cashier)}</p>` : ''}${shop.footer ? `<p class="ctr">${esc(shop.footer)}</p>` : ''}
</body></html>`;
}
