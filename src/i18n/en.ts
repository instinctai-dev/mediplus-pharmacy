import { commonEn } from './pages/common.en';
import { posEn } from './pages/pos.en';
import { salesEn } from './pages/sales.en';
import { productsEn } from './pages/products.en';
import { inventoryEn } from './pages/inventory.en';
import { customersEn } from './pages/customers.en';
import { prescriptionsEn } from './pages/prescriptions.en';
import { suppliersEn } from './pages/suppliers.en';
import { reportsEn } from './pages/reports.en';

const en = {
  ...commonEn, ...posEn, ...salesEn, ...productsEn, ...inventoryEn, ...customersEn, ...prescriptionsEn, ...suppliersEn, ...reportsEn,
  'app.name': 'Desktop App',
  'nav.dashboard': 'Dashboard', 'nav.items': 'Items', 'nav.users': 'Users', 'nav.settings': 'Settings',
  'common.search': 'Search...', 'common.save': 'Save', 'common.cancel': 'Cancel', 'common.delete': 'Delete',
  'common.edit': 'Edit', 'common.add': 'Add', 'common.actions': 'Actions', 'common.status': 'Status',
  'common.active': 'Active', 'common.inactive': 'Inactive', 'common.yes': 'Yes', 'common.no': 'No',
  'common.empty': 'No records found', 'common.loading': 'Loading...', 'common.rows': 'Rows', 'common.of': 'of',
  'common.prev': 'Previous', 'common.next': 'Next', 'common.confirmDelete': 'Delete this record? This cannot be undone.',
  'common.saved': 'Saved', 'common.deleted': 'Deleted', 'common.required': 'This field is required',
  'common.created': 'Created', 'common.all': 'All',
  'export.button': 'Export', 'export.done': 'Exported to {path}', 'import.button': 'Import',
  'import.done': 'Imported {n} rows', 'import.hint': 'JSON (array of objects) or CSV with a header row',
  'topbar.notifications': 'Notifications', 'topbar.noNotifications': 'No notifications',
  'topbar.clear': 'Clear all', 'topbar.logout': 'Sign out', 'topbar.profile': 'Change password',
  'auth.title': 'Sign in', 'auth.username': 'Username', 'auth.password': 'Password', 'auth.submit': 'Sign in',
  'auth.defaultHint': 'First run: admin / admin123 (you will be asked to change it).',
  'auth.changeTitle': 'Change password', 'auth.old': 'Current password', 'auth.new': 'New password (min 6)',
  'auth.mustChange': 'You must change the default password before continuing.',
  'dash.title': 'Overview', 'dash.totalItems': 'Total items', 'dash.activeItems': 'Active items',
  'dash.lowStock': 'Low stock (<10)', 'dash.stockValue': 'Stock value',
  'dash.byCategory': 'Items by category', 'dash.byStatus': 'Items by status', 'dash.stockTrend': 'Stock by item',
  'items.title': 'Items', 'items.name': 'Name', 'items.category': 'Category', 'items.price': 'Price',
  'items.stock': 'Stock', 'items.notes': 'Notes', 'items.new': 'New item', 'items.editTitle': 'Edit item',
  'items.print': 'Print receipt',
  'users.title': 'Users', 'users.username': 'Username', 'users.name': 'Full name', 'users.role': 'Role',
  'users.new': 'New user', 'users.resetPw': 'Reset password (optional)', 'role.admin': 'Admin',
  'role.manager': 'Manager', 'role.user': 'User',
  'settings.title': 'Settings', 'settings.language': 'Language', 'settings.theme': 'Theme',
  'settings.light': 'Light', 'settings.dark': 'Dark', 'settings.system': 'System',
  'settings.company': 'Company / receipt header', 'settings.companyName': 'Company name',
  'settings.currency': 'Currency code', 'settings.receiptFooter': 'Receipt footer',
  'settings.backup': 'Backup & restore', 'settings.backupHelp': 'Save a copy of the database file, or restore from one. Restoring signs everyone out.',
  'settings.backupNow': 'Create backup', 'settings.restore': 'Restore backup', 'settings.restoreConfirm': 'Replace all current data with the backup?',
  'settings.backupDone': 'Backup saved to {path}', 'settings.restoreDone': 'Backup restored. Please sign in again.',
  'settings.about': 'About', 'settings.version': 'Version'
};
export default en;
export type Key = keyof typeof en;
