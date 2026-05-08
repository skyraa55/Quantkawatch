import { useState, type FormEvent } from 'react';
import { useAppStore } from '../store';

const DEMO_ACCOUNTS = [
  {
    label: 'Super Admin',
    badgeClass: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
    icon: 'shield_with_heart',
    iconBg: 'bg-yellow-50',
    iconColor: 'text-yellow-600',
    email: 'superadmin@quantkawach.io',
    password: 'SuperAdmin@2026',
    access: 'Full access + Admin Management panel',
  },
  {
    label: 'Admin – Risk Manager',
    badgeClass: 'bg-primary/10 text-primary border border-primary/20',
    icon: 'manage_accounts',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    email: 'ankit.verma@securepay.in',
    password: 'Admin@1234',
    access: 'Dashboard · Transactions · Security Events · Policies',
  },
  {
    label: 'Admin – DevSecOps',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
    icon: 'manage_accounts',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    email: 'sneha.k@qfinance.io',
    password: 'Admin@5678',
    access: 'Dashboard · Crypto · Keys · Devices · Sessions',
  },
];

export default function LoginPage() {
  const { login, setAuthStep } = useAppStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoOpen, setDemoOpen] = useState(true);

  const autofill = (acc: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setError('Please enter your email and password.'); return; }
    setError('');
    setLoading(true);
    setTimeout(() => {
      const result = login(email, password);
      setLoading(false);
      if (result === 'pending') {
        setError('Your account is awaiting Super Admin approval. Please check back later.');
      } else if (result === 'wrong-password') {
        setError('Incorrect password. Please try again.');
      } else if (result === 'not-found') {
        setError('No account found with this email. Please register or contact your Super Admin.');
      }
    }, 700);
  };

  return (
    <main className="flex min-h-screen w-full">
      {/* LEFT: Brand section */}
      <section className="hidden lg:flex flex-col justify-between w-[45%] p-14 relative overflow-hidden bg-gradient-to-r from-primary to-primary-container text-on-primary">
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-primary-fixed to-transparent blur-3xl" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] rounded-full bg-gradient-to-tr from-secondary-fixed to-transparent blur-3xl" />
        </div>

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-4">
          <img src="/logo.png" alt="QuantKawach" className="h-14 w-auto object-contain rounded-2xl" />
        </div>

        {/* Tagline */}
        <div className="relative z-10 max-w-lg">
          <h2 className="text-4xl font-extrabold tracking-tight leading-[1.15] mb-6 font-manrope">
            Sovereign-grade security for financial infrastructure.
          </h2>
          <div className="flex gap-4 items-center">
            <div className="h-[1px] w-12 bg-on-primary opacity-30" />
            <p className="text-on-primary/80 font-medium tracking-wide text-sm">
              NIST-approved lattice-based cryptography, active now.
            </p>
          </div>
        </div>

        {/* Feature cards */}
        <div className="relative z-10 space-y-3">
          {[
            { icon: 'shield_lock', label: 'Zero-trust architecture' },
            { icon: 'key', label: 'Post-quantum key management' },
            { icon: 'verified_user', label: 'Real-time threat intelligence' },
          ].map(f => (
            <div key={f.label} className="flex items-center gap-3 bg-on-primary/5 border border-on-primary/10 rounded-2xl px-4 py-3 backdrop-blur-sm">
              <span className="material-symbols-outlined text-secondary-fixed-dim" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>{f.icon}</span>
              <span className="text-sm font-semibold text-on-primary/90">{f.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* RIGHT: Login form */}
      <section className="flex flex-col items-center justify-center w-full lg:w-[55%] p-6 md:p-10 lg:p-14 bg-surface-container-low overflow-y-auto">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center justify-center mb-10">
          <img src="/logo.png" alt="QuantKawach" className="h-10 w-auto rounded-lg" />
        </div>

        <div className="w-full max-w-md">

          {/* ── Demo Credentials Panel ── */}
          <div className="mb-6 rounded-2xl border border-yellow-200 bg-yellow-50/60 overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setDemoOpen(!demoOpen)}
              className="w-full flex items-center justify-between px-4 py-3 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-yellow-600" style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>experiment</span>
                <span className="text-xs font-black text-yellow-800 uppercase tracking-widest">Demo Mode — Test Accounts</span>
              </div>
              <span className="material-symbols-outlined text-yellow-600" style={{ fontSize: 18 }}>
                {demoOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {demoOpen && (
              <div className="px-4 pb-4 space-y-2 border-t border-yellow-200/60 pt-3">
                <p className="text-[11px] text-yellow-700 font-medium leading-relaxed mb-3">
                  Click any account to autofill credentials, then sign in.
                </p>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => autofill(acc)}
                    className="w-full flex items-center gap-3 bg-white hover:bg-yellow-50 border border-yellow-100 hover:border-yellow-300 rounded-2xl p-3 text-left transition-all group"
                  >
                    <div className={`${acc.iconBg} p-2 rounded-lg flex-shrink-0`}>
                      <span className={`material-symbols-outlined ${acc.iconColor}`} style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>{acc.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-xs font-black text-gray-800">{acc.label}</span>
                        <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full border ${acc.badgeClass}`}>
                          {acc.label.startsWith('Super') ? 'Super Admin' : 'Admin'}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-400 font-mono truncate">{acc.email}</p>
                      <p className="text-[10px] text-gray-500 leading-relaxed mt-0.5 line-clamp-1">{acc.access}</p>
                    </div>
                    <span className="material-symbols-outlined text-gray-300 group-hover:text-yellow-500 transition-colors flex-shrink-0" style={{ fontSize: 16 }}>
                      login
                    </span>
                  </button>
                ))}
                <div className="flex items-start gap-2 pt-2">
                  <span className="material-symbols-outlined text-gray-400 shrink-0" style={{ fontSize: 13 }}>info</span>
                  <p className="text-[10px] text-gray-400 leading-relaxed">
                    Two pending admin requests (Rahul Sharma, Priya Mehta) are pre-seeded in the Admin Management panel. 2FA accepts any 6 digits.
                  </p>
                </div>
              </div>
            )}
          </div>
          {/* ─────────────────────────────── */}

          <div className="text-center lg:text-left mb-6">
            <h3 className="text-2xl font-extrabold text-on-surface tracking-tight mb-1.5 font-manrope">Sign In</h3>
            <p className="text-on-surface-variant font-medium text-sm">Access your secure vault and monitoring tools.</p>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-modal border border-gray-100">
            <form className="space-y-5" onSubmit={handleSubmit}>
              {/* Email */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1" htmlFor="email">
                  Email or User ID
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 18}}>mail</span>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pl-11 text-sm"
                    placeholder="your@email.com"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex justify-between items-center mb-2 ml-1">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-on-surface-variant" htmlFor="password">Password</label>
                  <button type="button" className="text-[10px] uppercase tracking-widest font-bold text-primary hover:opacity-70 transition-opacity">
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 18}}>lock</span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pl-11 pr-12 text-sm"
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors">
                    <span className="material-symbols-outlined" style={{fontSize: 18}}>{showPassword ? 'visibility_off' : 'visibility'}</span>
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2 text-sm text-error font-medium bg-error-container/30 px-4 py-3 rounded-2xl border border-error/10">
                  <span className="material-symbols-outlined shrink-0" style={{fontSize: 16}}>error</span>
                  <span>{error}</span>
                </div>
              )}

              {/* Remember me */}
              <div className="flex items-center gap-3 py-1">
                <input id="remember" type="checkbox" className="w-4 h-4 rounded border-gray-100 text-primary focus:ring-primary/20" />
                <label htmlFor="remember" className="text-sm font-medium text-on-surface-variant select-none">
                  Remember me for 30 days
                </label>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading
                  ? <><span className="material-symbols-outlined animate-spin" style={{fontSize: 18}}>refresh</span> Verifying...</>
                  : <><span>Sign In</span><span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_forward</span></>
                }
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-100/20" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-[0.2em] font-black">
                <span className="bg-surface-container-lowest px-4 text-gray-400/60">OR</span>
              </div>
            </div>

            {/* SSO Options */}
            <div className="grid grid-cols-2 gap-3">
              <button className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl border border-gray-100/20 bg-surface hover:bg-surface-container-low transition-colors group text-sm">
                <span className="material-symbols-outlined text-gray-400 group-hover:text-primary transition-colors" style={{fontSize: 18}}>language</span>
                <span className="font-bold text-on-surface-variant text-xs">SSO</span>
              </button>
              <button className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl border border-gray-100/20 bg-surface hover:bg-surface-container-low transition-colors group text-sm">
                <span className="material-symbols-outlined text-gray-400 group-hover:text-primary transition-colors" style={{fontSize: 18}}>corporate_fare</span>
                <span className="font-bold text-on-surface-variant text-xs">Enterprise</span>
              </button>
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-7 space-y-5">
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-on-surface-variant">
                Admin registration?{' '}
                <button onClick={() => setAuthStep('register')} className="font-bold text-primary hover:underline">
                  Apply for access
                </button>
              </p>
              <p className="text-xs text-gray-400 text-center leading-relaxed">
                Super Admin access is restricted. Contact your system administrator for credentials.
              </p>
            </div>
            <div className="flex flex-col items-center gap-3 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-2 bg-secondary-container px-4 py-1.5 rounded-full">
                <span className="material-symbols-outlined text-on-secondary-container" style={{ fontSize: 13, fontVariationSettings: "'FILL' 1" }}>enhanced_encryption</span>
                <span className="text-[10px] uppercase tracking-widest font-black text-on-secondary-container">Protected by Quantum-Safe Encryption</span>
              </div>
              <p className="text-[10px] text-gray-400 text-center leading-relaxed">
                © 2026 QUANTKAWACH SECURE SYSTEMS.<br />ALL ACCESS IS MONITORED AND AUDITED.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
