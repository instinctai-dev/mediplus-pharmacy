import type { ReceiptData } from '../shared/types';

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function receiptHtml(d: ReceiptData): string {
  const cur = esc(d.currency ?? '');
  const money = (n: number) => `${n.toFixed(2)} ${cur}`.trim();
  const rows = d.lines
    .map((l) => `<tr><td>${esc(l.label)}${l.qty ? ` x${esc(l.qty)}` : ''}</td><td class="n">${l.price != null ? money(l.price * (l.qty ?? 1)) : ''}</td></tr>`)
    .join('');
  return `<!doctype html><html dir="${d.rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<style>
 @page { size: 80mm auto; margin: 4mm; }
 body { font: 12px/1.4 Tahoma, Arial, sans-serif; width: 72mm; margin: 0; color: #000; }
 h1 { font-size: 16px; text-align: center; margin: 0 0 2px; }
 p.sub, p.foot { text-align: center; margin: 2px 0; }
 table { width: 100%; border-collapse: collapse; margin-top: 8px; }
 td { padding: 2px 0; border-bottom: 1px dashed #999; }
 td.n { text-align: end; white-space: nowrap; }
 .total { font-weight: bold; font-size: 14px; }
</style></head><body>
<h1>${esc(d.title)}</h1>${d.subtitle ? `<p class="sub">${esc(d.subtitle)}</p>` : ''}
<p class="sub">${esc(new Date().toLocaleString())}</p>
<table>${rows}${d.total != null ? `<tr class="total"><td>Total</td><td class="n">${money(d.total)}</td></tr>` : ''}</table>
${d.footer ? `<p class="foot">${esc(d.footer)}</p>` : ''}
</body></html>`;
}

