import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { AppLayout } from './ui';
import Login from './pages/Login';
import POS from './pages/POS';
import Sales from './pages/Sales';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import Prescriptions from './pages/Prescriptions';
import Suppliers from './pages/Suppliers';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Settings from './pages/Settings';

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Login />;
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<POS />} />
          <Route path="sales" element={<Sales />} />
          <Route path="products" element={<Products />} />
          {user.role !== 'user' && <Route path="inventory" element={<Inventory />} />}
          <Route path="customers" element={<Customers />} />
          <Route path="prescriptions" element={<Prescriptions />} />
          {user.role !== 'user' && <Route path="suppliers" element={<Suppliers />} />}
          {user.role !== 'user' && <Route path="reports" element={<Reports />} />}
          {user.role === 'admin' && <Route path="users" element={<Users />} />}
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
