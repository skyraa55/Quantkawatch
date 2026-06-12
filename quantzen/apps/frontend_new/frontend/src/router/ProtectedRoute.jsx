import { Navigate } from 'react-router-dom';
import useBankStore from '../store/bankStore';

export default function ProtectedRoute({ children }) {
  const isLoggedIn = useBankStore((s) => s.isLoggedIn);
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  return children;
}
