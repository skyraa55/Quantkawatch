import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type AuthStep = 'login' | 'register' | '2fa' | 'device-trust' | 'dashboard' | 'pending-approval';
export type UserRole = 'super-admin' | 'admin' | null;

// ─── Types ──────────────────────────────────────────────────────────────────
export interface AdminRequest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  organization: string;
  role: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface ApprovedAdmin {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  organization: string;
  role: string;
  approvedAt: string;
  permissions: string[]; // list of route slugs e.g. ['dashboard', 'transactions', ...]
  lastLogin: string;
  status: 'active' | 'suspended';
}

export interface Transaction {
  id: string;
  timestamp: string;
  date: string;
  service: string;
  serviceColor: string;
  amount: number;
  status: 'Success' | 'Blocked' | 'Flagged' | 'Processing' | 'Monitored';
  description: string;
  channel: string;
}

// ─── All available pages / permissions ──────────────────────────────────────
export const ALL_PAGES = [
  { slug: 'dashboard',       label: 'Dashboard',       icon: 'dashboard' },
  { slug: 'transactions',    label: 'Transactions',    icon: 'sync_alt' },
  { slug: 'security-events', label: 'Security Events', icon: 'gpp_maybe' },
  { slug: 'services',        label: 'Services',        icon: 'dns' },
  { slug: 'policies',        label: 'Policies',        icon: 'policy' },
  { slug: 'crypto',          label: 'Crypto',          icon: 'enhanced_encryption' },
  { slug: 'keys',            label: 'Keys',            icon: 'key' },
  { slug: 'identities',      label: 'Identities',      icon: 'group' },
  { slug: 'devices',         label: 'Devices',         icon: 'devices' },
  { slug: 'sessions',        label: 'Sessions',        icon: 'recent_actors' },
  { slug: 'step-up',         label: 'Step-Up',         icon: 'verified_user' },
];

// ─── Hardcoded Super Admin ───────────────────────────────────────────────────
const SUPER_ADMIN_EMAIL    = 'superadmin@quantkawach.io';
const SUPER_ADMIN_PASSWORD = 'SuperAdmin@2026';

// ─── Mock seed data ──────────────────────────────────────────────────────────
const SEED_PENDING: AdminRequest[] = [
  {
    id: 'REQ-001',
    firstName: 'Rahul',
    lastName: 'Sharma',
    email: 'rahul.sharma@fintech.io',
    phone: '+91 98765 43210',
    organization: 'FinTech Solutions Pvt Ltd',
    role: 'Security Analyst',
    requestedAt: 'Apr 13, 2026 – 09:14 AM',
    status: 'pending',
  },
  {
    id: 'REQ-002',
    firstName: 'Priya',
    lastName: 'Mehta',
    email: 'priya.mehta@neobank.co',
    phone: '+91 87654 32109',
    organization: 'NeoBank Technologies',
    role: 'Compliance Officer',
    requestedAt: 'Apr 13, 2026 – 11:32 AM',
    status: 'pending',
  },
];

const SEED_APPROVED: ApprovedAdmin[] = [
  {
    id: 'ADM-001',
    firstName: 'Ankit',
    lastName: 'Verma',
    email: 'ankit.verma@securepay.in',
    password: 'Admin@1234',
    organization: 'SecurePay India',
    role: 'Risk Manager',
    approvedAt: 'Apr 10, 2026',
    permissions: ['dashboard', 'transactions', 'security-events', 'policies'],
    lastLogin: '14 Apr 2026, 14:22',
    status: 'active',
  },
  {
    id: 'ADM-002',
    firstName: 'Sneha',
    lastName: 'Kulkarni',
    email: 'sneha.k@qfinance.io',
    password: 'Admin@5678',
    organization: 'QFinance',
    role: 'DevSecOps Lead',
    approvedAt: 'Apr 11, 2026',
    permissions: ['dashboard', 'crypto', 'keys', 'devices', 'sessions'],
    lastLogin: '14 Apr 2026, 10:05',
    status: 'active',
  },
];

const INITIAL_TRANSACTIONS: Transaction[] = [
  { id: 'TX_9921_XQ_08', timestamp: '14:22:01 UTC', date: 'Apr 10, 2026', service: 'Ledger-Alpha-01', serviceColor: 'bg-blue-400', amount: 12400, status: 'Success', description: 'NEFT Transfer to HDFC', channel: 'API Gateway' },
  { id: 'TX_8812_PZ_44', timestamp: '14:18:45 UTC', date: 'Apr 10, 2026', service: 'Quantum-Vault-7', serviceColor: 'bg-purple-400', amount: 850230, status: 'Blocked', description: 'Anomaly: Cross-border Limit Exceeded', channel: 'API Gateway' },
  { id: 'TX_7734_YY_91', timestamp: '14:15:12 UTC', date: 'Apr 10, 2026', service: 'Ledger-Beta-02', serviceColor: 'bg-blue-400', amount: 2100.5, status: 'Success', description: 'UPI Payment - Grocery', channel: 'Mobile SDK' },
  { id: 'TX_1145_BB_12', timestamp: '13:59:30 UTC', date: 'Apr 10, 2026', service: 'Edge-Gateway-S1', serviceColor: 'bg-orange-400', amount: 155000, status: 'Processing', description: 'RTGS High-value Settlement', channel: 'Web Dashboard' },
  { id: 'TX_5532_KK_00', timestamp: '13:45:10 UTC', date: 'Apr 10, 2026', service: 'Ledger-Alpha-01', serviceColor: 'bg-blue-400', amount: 500, status: 'Success', description: 'IMPS Transfer', channel: 'Mobile SDK' },
  { id: 'TX_4421_MM_33', timestamp: '13:30:00 UTC', date: 'Apr 10, 2026', service: 'Auth-Core-01', serviceColor: 'bg-emerald-400', amount: 0, status: 'Flagged', description: 'Suspicious Login Attempt', channel: 'Web Dashboard' },
];

// ─── Store Interface ─────────────────────────────────────────────────────────
interface AppState {
  // Auth
  authStep: AuthStep;
  userRole: UserRole;
  userEmail: string;
  userName: string;
  userPermissions: string[]; // admin: granted slugs; super-admin: [] (ignored, has all)
  setAuthStep: (step: AuthStep) => void;
  setUserEmail: (email: string) => void;
  login: (email: string, password: string) => 'super-admin' | 'admin' | 'wrong-password' | 'pending' | 'not-found';
  logout: () => void;

  // Session
  sessionTimeoutVisible: boolean;
  setSessionTimeoutVisible: (v: boolean) => void;
  lastActivity: number;
  updateActivity: () => void;

  // Admin management (super admin actions)
  pendingAdmins: AdminRequest[];
  approvedAdmins: ApprovedAdmin[];
  registerAdminRequest: (req: Omit<AdminRequest, 'id' | 'requestedAt' | 'status'>) => void;
  approveAdmin: (id: string) => void;
  rejectAdmin: (id: string) => void;
  grantPermission: (adminId: string, slug: string) => void;
  revokePermission: (adminId: string, slug: string) => void;
  togglePermission: (adminId: string, slug: string) => void;
  suspendAdmin: (adminId: string) => void;
  activateAdmin: (adminId: string) => void;

  // Banking state (legacy simulation pages)
  balance: number;
  ccOutstanding: number;
  deductBalance: (amount: number) => void;
  makePayment: (amount: number) => void;

  // Transactions
  transactions: Transaction[];
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
}

// ─── Store ───────────────────────────────────────────────────────────────────
export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  authStep: 'login',
  userRole: null,
  userEmail: '',
  userName: '',
  userPermissions: [],
  setAuthStep: (step) => set({ authStep: step }),
  setUserEmail: (email) => set({ userEmail: email }),

  login: (email, password) => {
    const { approvedAdmins, pendingAdmins } = get();

    // Super Admin check
    if (email === SUPER_ADMIN_EMAIL && password === SUPER_ADMIN_PASSWORD) {
      set({ userRole: 'super-admin', userEmail: email, userName: 'Super Admin', userPermissions: [], authStep: '2fa' });
      return 'super-admin';
    }

    // Check if this email is a pending admin awaiting approval
    const pending = pendingAdmins.find(a => a.email === email && a.status === 'pending');
    if (pending) return 'pending';

    // Check approved admins
    const admin = approvedAdmins.find(a => a.email === email && a.status === 'active');
    if (admin) {
      if (admin.password !== password) return 'wrong-password';
      set({ userRole: 'admin', userEmail: email, userName: `${admin.firstName} ${admin.lastName}`, userPermissions: admin.permissions, authStep: '2fa' });
      return 'admin';
    }

    return 'not-found';
  },

  logout: () => set({ authStep: 'login', userRole: null, userEmail: '', userName: '', userPermissions: [] }),

  sessionTimeoutVisible: false,
  setSessionTimeoutVisible: (v) => set({ sessionTimeoutVisible: v }),
  lastActivity: Date.now(),
  updateActivity: () => set({ lastActivity: Date.now(), sessionTimeoutVisible: false }),

  // Admin management
  pendingAdmins: SEED_PENDING,
  approvedAdmins: SEED_APPROVED,

  registerAdminRequest: (req) => {
    const newReq: AdminRequest = {
      ...req,
      id: `REQ-${Date.now()}`,
      requestedAt: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      status: 'pending',
    };
    set((s) => ({ pendingAdmins: [...s.pendingAdmins, newReq], authStep: 'pending-approval' }));
  },

  approveAdmin: (id) => {
    const { pendingAdmins } = get();
    const req = pendingAdmins.find(a => a.id === id);
    if (!req) return;
    const newAdmin: ApprovedAdmin = {
      id: `ADM-${Date.now()}`,
      firstName: req.firstName,
      lastName: req.lastName,
      email: req.email,
      password: 'Admin@1234', // default password assigned
      organization: req.organization,
      role: req.role,
      approvedAt: new Date().toLocaleDateString('en-IN'),
      permissions: ['dashboard'],
      lastLogin: 'Never',
      status: 'active',
    };
    set((s) => ({
      pendingAdmins: s.pendingAdmins.map(a => a.id === id ? { ...a, status: 'approved' } : a),
      approvedAdmins: [...s.approvedAdmins, newAdmin],
    }));
  },

  rejectAdmin: (id) => {
    set((s) => ({
      pendingAdmins: s.pendingAdmins.map(a => a.id === id ? { ...a, status: 'rejected' } : a),
    }));
  },

  grantPermission: (adminId, slug) => {
    set((s) => ({
      approvedAdmins: s.approvedAdmins.map(a =>
        a.id === adminId && !a.permissions.includes(slug)
          ? { ...a, permissions: [...a.permissions, slug] }
          : a
      ),
    }));
  },

  revokePermission: (adminId, slug) => {
    set((s) => ({
      approvedAdmins: s.approvedAdmins.map(a =>
        a.id === adminId ? { ...a, permissions: a.permissions.filter(p => p !== slug) } : a
      ),
    }));
  },

  togglePermission: (adminId, slug) => {
    const admin = get().approvedAdmins.find(a => a.id === adminId);
    if (!admin) return;
    if (admin.permissions.includes(slug)) {
      get().revokePermission(adminId, slug);
    } else {
      get().grantPermission(adminId, slug);
    }
  },

  suspendAdmin: (adminId) => {
    set((s) => ({
      approvedAdmins: s.approvedAdmins.map(a => a.id === adminId ? { ...a, status: 'suspended' } : a),
    }));
  },

  activateAdmin: (adminId) => {
    set((s) => ({
      approvedAdmins: s.approvedAdmins.map(a => a.id === adminId ? { ...a, status: 'active' } : a),
    }));
  },

  // Banking state
  balance: 100000,
  ccOutstanding: 25000,
  deductBalance: (amount) => set((s) => ({ balance: Math.max(0, s.balance - amount) })),
  makePayment: (amount) => set((s) => ({
    ccOutstanding: Math.max(0, s.ccOutstanding - amount),
    balance: Math.max(0, s.balance - amount),
  })),

  // Transactions
  transactions: INITIAL_TRANSACTIONS,
  addTransaction: (t) => set((s) => ({
    transactions: [{ ...t, id: `TX_${Date.now()}_NEW` }, ...s.transactions],
  })),
    }),
    {
      name: "qk-control-panel-store",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState) => {
        const state = (persistedState ?? {}) as Partial<AppState>;
        return {
          ...state,
          authStep: "login" as AuthStep,
          userRole: null as UserRole,
          userEmail: "",
          userName: "",
          userPermissions: []
        };
      },
      partialize: (state) => ({
        pendingAdmins: state.pendingAdmins,
        approvedAdmins: state.approvedAdmins,
        balance: state.balance,
        ccOutstanding: state.ccOutstanding,
        transactions: state.transactions
      })
    }
  )
);
