import { Outlet, Navigate } from 'react-router-dom';
import useBankStore from '../store/bankStore';
import AppLayout from '../layouts/AppLayout';

export default function AppLayoutWrapper() {
  const isLoggedIn = useBankStore((s) => s.isLoggedIn);
  
  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
