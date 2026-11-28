import { commonAr } from './pages/common.ar';
import { posAr } from './pages/pos.ar';
import { salesAr } from './pages/sales.ar';
import { productsAr } from './pages/products.ar';
import { inventoryAr } from './pages/inventory.ar';
import { customersAr } from './pages/customers.ar';
import { prescriptionsAr } from './pages/prescriptions.ar';
import { suppliersAr } from './pages/suppliers.ar';
import { reportsAr } from './pages/reports.ar';
import type { Key } from './en';

const ar: Record<Key, string> = {
  ...commonAr, ...posAr, ...salesAr, ...productsAr, ...inventoryAr, ...customersAr, ...prescriptionsAr, ...suppliersAr, ...reportsAr,
  'app.name': 'تطبيق سطح المكتب',
  'nav.dashboard': 'لوحة التحكم', 'nav.items': 'العناصر', 'nav.users': 'المستخدمون', 'nav.settings': 'الإعدادات',
  'common.search': 'بحث...', 'common.save': 'حفظ', 'common.cancel': 'إلغاء', 'common.delete': 'حذف',
  'common.edit': 'تعديل', 'common.add': 'إضافة', 'common.actions': 'إجراءات', 'common.status': 'الحالة',
  'common.active': 'نشط', 'common.inactive': 'غير نشط', 'common.yes': 'نعم', 'common.no': 'لا',
  'common.empty': 'لا توجد سجلات', 'common.loading': 'جارٍ التحميل...', 'common.rows': 'الصفوف', 'common.of': 'من',
  'common.prev': 'السابق', 'common.next': 'التالي', 'common.confirmDelete': 'حذف هذا السجل؟ لا يمكن التراجع.',
  'common.saved': 'تم الحفظ', 'common.deleted': 'تم الحذف', 'common.required': 'هذا الحقل مطلوب',
  'common.created': 'تاريخ الإنشاء', 'common.all': 'الكل',
  'export.button': 'تصدير', 'export.done': 'تم التصدير إلى {path}', 'import.button': 'استيراد',
  'import.done': 'تم استيراد {n} صف', 'import.hint': 'ملف JSON (مصفوفة كائنات) أو CSV بصف عناوين',
  'topbar.notifications': 'الإشعارات', 'topbar.noNotifications': 'لا توجد إشعارات',
  'topbar.clear': 'مسح الكل', 'topbar.logout': 'تسجيل الخروج', 'topbar.profile': 'تغيير كلمة المرور',
  'auth.title': 'تسجيل الدخول', 'auth.username': 'اسم المستخدم', 'auth.password': 'كلمة المرور', 'auth.submit': 'دخول',
  'auth.defaultHint': 'أول تشغيل: admin / admin123 (سيُطلب منك تغييرها).',
  'auth.changeTitle': 'تغيير كلمة المرور', 'auth.old': 'كلمة المرور الحالية', 'auth.new': 'كلمة المرور الجديدة (6 على الأقل)',
  'auth.mustChange': 'يجب تغيير كلمة المرور الافتراضية قبل المتابعة.',
  'dash.title': 'نظرة عامة', 'dash.totalItems': 'إجمالي العناصر', 'dash.activeItems': 'العناصر النشطة',
  'dash.lowStock': 'مخزون منخفض (<10)', 'dash.stockValue': 'قيمة المخزون',
  'dash.byCategory': 'العناصر حسب الفئة', 'dash.byStatus': 'العناصر حسب الحالة', 'dash.stockTrend': 'المخزون لكل عنصر',
  'items.title': 'العناصر', 'items.name': 'الاسم', 'items.category': 'الفئة', 'items.price': 'السعر',
  'items.stock': 'المخزون', 'items.notes': 'ملاحظات', 'items.new': 'عنصر جديد', 'items.editTitle': 'تعديل العنصر',
  'items.print': 'طباعة إيصال',
  'users.title': 'المستخدمون', 'users.username': 'اسم المستخدم', 'users.name': 'الاسم الكامل', 'users.role': 'الدور',
  'users.new': 'مستخدم جديد', 'users.resetPw': 'إعادة تعيين كلمة المرور (اختياري)', 'role.admin': 'مدير النظام',
  'role.manager': 'مدير', 'role.user': 'مستخدم',
  'settings.title': 'الإعدادات', 'settings.language': 'اللغة', 'settings.theme': 'المظهر',
  'settings.light': 'فاتح', 'settings.dark': 'داكن', 'settings.system': 'النظام',
  'settings.company': 'الشركة / ترويسة الإيصال', 'settings.companyName': 'اسم الشركة',
  'settings.currency': 'رمز العملة', 'settings.receiptFooter': 'تذييل الإيصال',
  'settings.backup': 'النسخ الاحتياطي والاستعادة', 'settings.backupHelp': 'احفظ نسخة من ملف قاعدة البيانات أو استعدها. الاستعادة تسجّل خروج الجميع.',
  'settings.backupNow': 'إنشاء نسخة احتياطية', 'settings.restore': 'استعادة نسخة', 'settings.restoreConfirm': 'استبدال كل البيانات الحالية بالنسخة الاحتياطية؟',
  'settings.backupDone': 'تم حفظ النسخة في {path}', 'settings.restoreDone': 'تمت الاستعادة. سجّل الدخول من جديد.',
  'settings.about': 'حول', 'settings.version': 'الإصدار'
};
export default ar;
