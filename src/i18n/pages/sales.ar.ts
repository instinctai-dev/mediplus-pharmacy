import type { salesEn } from './sales.en';

export const salesAr: Record<keyof typeof salesEn, string> = {
  'sales.title': 'المبيعات',
  'sales.number': 'رقم الفاتورة #',
  'sales.customer': 'العميل',
  'sales.items': 'الأصناف',
  'sales.tax': 'الضريبة',
  'sales.completed': 'مكتمل',
  'sales.refunded': 'مسترجع',
  'sales.anyPayment': 'أي طريقة دفع',
  'sales.anyStatus': 'أي حالة',
  'sales.sale': 'فاتورة',
  'sales.cashier': 'الكاشير',
  'sales.refund': 'استرجاع الفاتورة',
  'sales.refundConfirm': 'استرجاع هذه الفاتورة؟ ستُعاد الأصناف إلى المخزون.',
  'sales.refundDone': 'تم استرجاع الفاتورة وإعادة المخزون'
};
