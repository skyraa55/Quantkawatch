import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from './components/ui/toaster';
import AppLayoutWrapper from './layouts/AppLayoutWrapper';
import useBankStore from './store/bankStore';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OtpPage from './pages/OtpPage';
import GroverDemoPage from './pages/GroverDemoPage';
import DashboardPage from './pages/DashboardPage';
import AccountsPage from './pages/AccountsPage';
import PayPage from './pages/PayPage';
import CreditCardPage from './pages/CreditCardPage';
import DebitCardPage from './pages/DebitCardPage';
import TransactionsPage from './pages/TransactionsPage';
import BillsPage from './pages/BillsPage';
import LoansPage from './pages/LoansPage';
import SettingsPage from './pages/SettingsPage';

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
        <Route path="/grover-demo" element={<GroverDemoPage />} />
        <Route element={<AppLayoutWrapper />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/payments" element={<PayPage />} />
          <Route path="/send" element={<PayPage initialMode="NETBANKING" />} />
          <Route path="/netbanking" element={<PayPage initialMode="NETBANKING" />} />
          <Route path="/upi" element={<PayPage initialMode="UPI" />} />
          <Route path="/pay" element={<Navigate to="/payments" replace />} />
          <Route path="/cards" element={<CreditCardPage />} />
          <Route path="/credit-card" element={<Navigate to="/cards" replace />} />
          <Route path="/debit-card" element={<DebitCardPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/loans" element={<LoansPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  );
}
