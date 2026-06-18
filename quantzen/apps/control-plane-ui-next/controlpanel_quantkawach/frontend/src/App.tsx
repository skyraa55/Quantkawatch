import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store';

import SessionTimeoutModal from './components/SessionTimeoutModal';
import DashboardLayout from './components/DashboardLayout';

import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import TwoFactorPage from './pages/TwoFactorPage';
import DeviceTrustPage from './pages/DeviceTrustPage';
import ControlCenterPage from './pages/ControlCenterPage';
import TransactionLogPage from './pages/TransactionLogPage';
import SecurityEventsPage from './pages/SecurityEventsPage';
import ServicesPage from './pages/ServicesPage';
import SecurityPoliciesPage from './pages/SecurityPoliciesPage';
import CryptoManagementPage from './pages/CryptoManagementPage';
import KeysPage from './pages/KeysPage';
import IdentityRegistryPage from './pages/IdentityRegistryPage';
import SessionsPage from './pages/SessionsPage';
import DeviceRegistryPage from './pages/DeviceRegistryPage';
import StepUpTokensPage from './pages/StepUpTokensPage';
import AdminManagementPage from './pages/AdminManagementPage';
import AttackDemosPage from './pages/AttackDemosPage';
// ─── Protected Route ──────────────────────────────────────────────────────────
// Checks if the admin has permission for this slug. Super admins bypass.
function ProtectedRoute({ slug, children }: { slug: string; children: ReactNode }) {
  const { userRole, userPermissions } = useAppStore();
  if (userRole === 'super-admin') return <>{children}</>;
  if (userPermissions.includes(slug)) return <>{children}</>;
  return <Navigate to="/dashboard" replace />;
 
 

}

// ─── Pending Approval Screen ──────────────────────────────────────────────────
function PendingApprovalScreen() {
  const { logout } = useAppStore();
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-surface-container-low p-6">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-3 mb-8">
          <img src="/logo.png" alt="QuantKawach" className="h-10 w-auto rounded-xl" />
        </div>
        <div className="bg-surface-container-lowest rounded-3xl p-10 shadow-modal border border-outline-variant/10">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="material-symbols-outlined text-amber-600" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}>schedule</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-on-surface font-manrope mb-3">Awaiting Approval</h2>
          <p className="text-on-surface-variant text-sm leading-relaxed mb-8">
            Your admin account is currently under review by the Super Admin. You'll receive access once approved.
          </p>
          <button onClick={logout} className="btn-primary w-full py-3 text-sm">Return to Login</button>
        </div>
      </div>
    </main>
  );
}

// ─── App Content ──────────────────────────────────────────────────────────────
function AppContent() {
  const { authStep, updateActivity, userRole } = useAppStore();

  useEffect(() => {
    if (authStep !== 'dashboard') return;
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach(e => document.addEventListener(e, updateActivity));

    const interval = setInterval(() => {
      const { lastActivity, setSessionTimeoutVisible } = useAppStore.getState();
      const idleTime = Date.now() - lastActivity;
      if (idleTime > 300000) setSessionTimeoutVisible(true);
    }, 5000);

    return () => {
      events.forEach(e => document.removeEventListener(e, updateActivity));
      clearInterval(interval);
    };
  }, [authStep, updateActivity]);

  if (authStep === 'login') return <LoginPage />;
  if (authStep === 'register') return <RegistrationPage />;
  if (authStep === 'pending-approval') return <PendingApprovalScreen />;
  if (authStep === '2fa') return <TwoFactorPage />;
  if (authStep === 'device-trust') return <DeviceTrustPage />;

  // Dashboard (role-gated)
  const isSuperAdmin = userRole === 'super-admin';

  return (
    <DashboardLayout>
      <Routes>
        {/* Always visible after login */}
        <Route path="/dashboard" element={<ControlCenterPage />} />

        {/* Role-gated routes */}
        <Route path="/transactions" element={<ProtectedRoute slug="transactions"><TransactionLogPage /></ProtectedRoute>} />
        <Route path="/security-events" element={<ProtectedRoute slug="security-events"><SecurityEventsPage /></ProtectedRoute>} />
        <Route path="/services" element={<ProtectedRoute slug="services"><ServicesPage /></ProtectedRoute>} />
        <Route path="/policies" element={<ProtectedRoute slug="policies"><SecurityPoliciesPage /></ProtectedRoute>} />
        <Route path="/crypto" element={<ProtectedRoute slug="crypto"><CryptoManagementPage /></ProtectedRoute>} />
        <Route path="/keys" element={<ProtectedRoute slug="keys"><KeysPage /></ProtectedRoute>} />
        <Route path="/identities" element={<ProtectedRoute slug="identities"><IdentityRegistryPage /></ProtectedRoute>} />
        <Route path="/devices" element={<ProtectedRoute slug="devices"><DeviceRegistryPage /></ProtectedRoute>} />
        <Route path="/sessions" element={<ProtectedRoute slug="sessions"><SessionsPage /></ProtectedRoute>} />
        <Route path="/step-up" element={<ProtectedRoute slug="step-up"><StepUpTokensPage /></ProtectedRoute>} />
         <Route path="/attack-demos" element={<ProtectedRoute slug="attack-demos"><AttackDemosPage /></ProtectedRoute>} />


        {/* Super Admin only */}
        {isSuperAdmin && (
          <Route path="/admin-management" element={<AdminManagementPage />} />
        )}

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </DashboardLayout>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <SessionTimeoutModal />
      <AppContent />
    </BrowserRouter>
  );
}
