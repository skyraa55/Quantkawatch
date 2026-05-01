import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from './components/ui/toaster';
import ProtectedRoute from './router/ProtectedRoute';
import useBankStore from './store/bankStore';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OtpPage from './pages/OtpPage';
import DashboardPage from './pages/DashboardPage';
import AccountsPage from './pages/AccountsPage';
import PayPage from './pages/PayPage';
import CreditCardPage from './pages/CreditCardPage';
import DebitCardPage from './pages/DebitCardPage';
import TransactionsPage from './pages/TransactionsPage';
import BillsPage from './pages/BillsPage';
import LoansPage from './pages/LoansPage';
import SettingsPage from './pages/SettingsPage';

function Protected(element) {
  return <ProtectedRoute>{element}</ProtectedRoute>;
}

export default function App() {
  const isLoggedIn = useBankStore((state) => state.isLoggedIn);
  const rehydrateSession = useBankStore((state) => state.rehydrateSession);

  useEffect(() => {
    if (isLoggedIn) {
      void rehydrateSession();
    }
  }, [isLoggedIn, rehydrateSession]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/otp" element={<OtpPage />} />
        <Route path="/dashboard" element={Protected(<DashboardPage />)} />
        <Route path="/accounts" element={Protected(<AccountsPage />)} />
        <Route path="/payments" element={Protected(<PayPage />)} />
        <Route path="/send" element={Protected(<PayPage initialMode="NETBANKING" />)} />
        <Route path="/netbanking" element={Protected(<PayPage initialMode="NETBANKING" />)} />
        <Route path="/upi" element={Protected(<PayPage initialMode="UPI" />)} />
        <Route path="/pay" element={<Navigate to="/payments" replace />} />
        <Route path="/cards" element={Protected(<CreditCardPage />)} />
        <Route path="/credit-card" element={<Navigate to="/cards" replace />} />
        <Route path="/debit-card" element={Protected(<DebitCardPage />)} />
        <Route path="/transactions" element={Protected(<TransactionsPage />)} />
        <Route path="/bills" element={Protected(<BillsPage />)} />
        <Route path="/loans" element={Protected(<LoansPage />)} />
        <Route path="/settings" element={Protected(<SettingsPage />)} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  );
}
