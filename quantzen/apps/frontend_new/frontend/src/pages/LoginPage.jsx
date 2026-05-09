import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import useBankStore, { delay } from '../store/bankStore';
import { DEMO_CREDENTIALS } from '../data/mockData';
import { loginWithDemoMpinIdentifierAdapter, resetProtectedDemoCustomerMpinAdapter } from '../api/adapters/frontendCompat';

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useBankStore((state) => state.login);
  const loginWithCustomerId = useBankStore((state) => state.loginWithCustomerId);

  const [mode, setMode] = useState('password');
  const [form, setForm] = useState({ customerId: '', password: '', mpin: '' });
  const [resetForm, setResetForm] = useState({ mobile: '', mpin: '', confirmMpin: '' });
  const [resetRequired, setResetRequired] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
    setNotice('');
  };

  const setResetField = (name, value) => {
    const nextValue = name === 'mobile' || name.toLowerCase().includes('mpin')
      ? value.replace(/\D/g, '').slice(0, name === 'mobile' ? 20 : 4)
      : value;
    setResetForm((prev) => ({ ...prev, [name]: nextValue }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
    setNotice('');
  };

  const validate = () => {
    const next = {};
    if (!form.customerId.trim()) next.customerId = 'Customer ID is required';
    if (mode === 'password') {
      if (!form.password.trim()) next.password = 'Password is required';
    } else {
      if (!/^\d{4}$/.test(form.mpin.trim())) {
        next.mpin = 'MPIN must be exactly 4 digits';
      }
      const identifier = form.customerId.trim();
      if (!/^FB-/i.test(identifier) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        next.customerId = 'Enter Customer ID (FB-...) or registered email';
      }
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    await delay(1000);
    let result;
    if (mode === 'password') {
      result = await login(form.customerId.trim(), form.password.trim());
    } else {
      result = await loginWithDemoMpinIdentifierAdapter(form.customerId.trim(), form.mpin.trim());
    }
    setLoading(false);

    if (!result.ok) {
      if (mode === 'mpin' && result.code === 'MPIN_RESET_REQUIRED') {
        setResetRequired(true);
        setApiError('');
        setNotice('QuantZen protection is now active. Your earlier MPIN was created before secure access was enabled, so please verify your mobile number and generate a protected MPIN.');
        return;
      }
      setApiError(result.message);
      return;
    }
    if (mode === 'mpin') {
      const customerId = result.data?.customerId;
      const session = await loginWithCustomerId(customerId, form.customerId.trim());
      if (!session.ok) {
        setApiError(session.message || 'Unable to initialize customer session after MPIN login.');
        return;
      }
      navigate('/dashboard', { state: { identifier: form.customerId.trim(), customerId } });
      return;
    }
    navigate('/otp', { state: { identifier: form.customerId.trim() } });
  };

  const validateReset = () => {
    const next = {};
    const identifier = form.customerId.trim();
    if (!identifier) next.customerId = 'Customer ID or email is required';
    if (!resetForm.mobile.trim()) next.mobile = 'Registered mobile number is required';
    if (!/^\d{4}$/.test(resetForm.mpin)) next.resetMpin = 'New MPIN must be exactly 4 digits';
    if (resetForm.confirmMpin !== resetForm.mpin) next.confirmMpin = 'MPIN confirmation does not match';
    return next;
  };

  const handleProtectedReset = async (e) => {
    e.preventDefault();
    const errs = validateReset();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setResetLoading(true);
    const reset = await resetProtectedDemoCustomerMpinAdapter(form.customerId.trim(), resetForm.mobile.trim(), resetForm.mpin);
    if (!reset.ok) {
      setResetLoading(false);
      setApiError(reset.message);
      return;
    }

    const loginResult = await loginWithDemoMpinIdentifierAdapter(form.customerId.trim(), resetForm.mpin);
    if (!loginResult.ok) {
      setResetLoading(false);
      setApiError(loginResult.message || 'Protected MPIN was saved, but login needs to be retried.');
      return;
    }

    const customerId = loginResult.data?.customerId || reset.data?.customerId;
    const session = await loginWithCustomerId(customerId, form.customerId.trim());
    setResetLoading(false);
    if (!session.ok) {
      setApiError(session.message || 'Protected MPIN saved, but session initialization failed.');
      return;
    }
    navigate('/dashboard', { state: { identifier: form.customerId.trim(), customerId } });
  };

  return (
    <AuthLayout>
      <div className="mb-10">
        <h2 className="font-headline text-3xl font-black text-slate-900 mb-2 tracking-tight">Sign In</h2>
        <p className="text-sm text-slate-500 font-medium">Access your secure simulator environment.</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode('password')}
          className={`rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wider transition ${mode === 'password' ? 'bg-white text-slate-900 shadow' : 'text-slate-500'}`}
        >
          Password Login
        </button>
        <button
          type="button"
          onClick={() => setMode('mpin')}
          className={`rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wider transition ${mode === 'mpin' ? 'bg-white text-slate-900 shadow' : 'text-slate-500'}`}
        >
          MPIN Login
        </button>
      </div>

      {/* Demo credentials banner */}
      <div className="mb-8 rounded-2xl border border-amber-100 bg-amber-50/50 p-5 text-[11px] font-bold text-amber-800 leading-relaxed group">
        <div className="flex items-center justify-between mb-2">
          <p className="font-black uppercase tracking-widest text-amber-700">Simulator Access</p>
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 group-hover:animate-ping" />
        </div>
        <p className="font-mono bg-white/50 px-2 py-1 rounded inline-block mb-3 border border-amber-100">
          ID: {DEMO_CREDENTIALS.customerId} | Pass: {DEMO_CREDENTIALS.password}
        </p>
        <button
          type="button"
          onClick={() =>
            setForm((prev) => ({
              ...prev,
              customerId: DEMO_CREDENTIALS.customerId,
              password: DEMO_CREDENTIALS.password,
            }))
          }
          className="block w-full text-left text-amber-700 hover:underline transition font-black uppercase tracking-widest"
        >
          Auto-fill credentials →
        </button>
      </div>

      {apiError && (
        <div className="mb-6 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600 flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">warning</span>
          {apiError}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs font-bold text-blue-700 flex items-start gap-2 leading-relaxed">
          <span className="material-symbols-outlined text-[18px]">verified_user</span>
          {notice}
        </div>
      )}

      {resetRequired ? (
        <form onSubmit={handleProtectedReset} className="space-y-5" noValidate>
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 mb-1">Secure MPIN Regeneration</p>
            <p className="text-sm font-bold text-slate-900">Protected access has been activated for this banking portal.</p>
            <p className="mt-2 text-xs font-medium leading-relaxed text-slate-500">
              Verify your registered mobile number and create a new 4-digit MPIN. This replaces the older vulnerable MPIN and binds the credential to the protected QuantZen flow.
            </p>
          </div>
          <Field
            label="Customer ID or Email"
            icon="account_circle"
            value={form.customerId}
            onChange={(v) => setField('customerId', v)}
            placeholder="FB-XXXX-0000 or name@email.com"
            error={errors.customerId}
          />
          <Field
            label="Registered Mobile Number"
            icon="smartphone"
            value={resetForm.mobile}
            onChange={(v) => setResetField('mobile', v)}
            placeholder="Enter registered mobile"
            error={errors.mobile}
          />
          <Field
            label="New Protected MPIN"
            icon="dialpad"
            type="password"
            value={resetForm.mpin}
            onChange={(v) => setResetField('mpin', v)}
            placeholder="••••"
            error={errors.resetMpin}
          />
          <Field
            label="Confirm Protected MPIN"
            icon="shield_lock"
            type="password"
            value={resetForm.confirmMpin}
            onChange={(v) => setResetField('confirmMpin', v)}
            placeholder="••••"
            error={errors.confirmMpin}
          />
          <button
            type="submit"
            disabled={resetLoading}
            className="brand-gradient mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
          >
            {resetLoading ? 'Generating protected MPIN...' : (
              <>
                Generate Protected MPIN
                <span className="material-symbols-outlined text-[20px]">enhanced_encryption</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setResetRequired(false);
              setNotice('');
              setApiError('');
              setResetForm({ mobile: '', mpin: '', confirmMpin: '' });
            }}
            className="w-full text-center text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-primary transition"
          >
            Back to login
          </button>
        </form>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Field
          label="Customer ID or Email"
          icon="account_circle"
          value={form.customerId}
          onChange={(v) => setField('customerId', v)}
          placeholder="FB-XXXX-0000 or name@email.com"
          error={errors.customerId}
        />
        {mode === 'password' ? (
          <Field
            label="Password"
            icon="lock"
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={(v) => setField('password', v)}
            placeholder="••••••••"
            error={errors.password}
            onToggle={() => setShowPassword((p) => !p)}
            visible={showPassword}
          />
        ) : (
          <Field
            label="MPIN"
            icon="dialpad"
            type="password"
            value={form.mpin}
            onChange={(v) => setField('mpin', v.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            error={errors.mpin}
          />
        )}

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
        >
          {loading ? 'Authenticating...' : (
            <>
              {mode === 'password' ? 'Secure Login' : 'Login with MPIN'}
              <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
            </>
          )}
        </button>
      </form>
      )}

      <div className="mt-10 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
        <button type="button" className="hover:text-primary transition">Recovery</button>
        <div className="flex items-center gap-4">
          <Link to="/grover-demo" className="text-amber-600 hover:underline transition">Grover Demo</Link>
          <Link to="/register" className="text-primary hover:underline transition">Create Account</Link>
        </div>
      </div>
    </AuthLayout>
  );
}

function Field({ label, icon, type = 'text', value, onChange, placeholder, error, onToggle, visible }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-0.5">{label}</label>
      <div className="relative group">
        <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-slate-300 group-focus-within:text-primary transition-colors">
          {icon}
        </span>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-2xl border-2 bg-slate-50/50 py-4 pl-12 pr-12 text-sm font-bold text-slate-900 outline-none transition-all ${
            error
              ? 'border-red-100 bg-red-50/50'
              : 'border-transparent focus:border-primary/20 focus:bg-white focus:shadow-xl'
          }`}
        />
        {onToggle && (
          <button type="button" onClick={onToggle} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-[20px]">{visible ? 'visibility_off' : 'visibility'}</span>
          </button>
        )}
      </div>
      {error && <p className="text-[10px] font-black text-red-500 uppercase tracking-widest ml-0.5 mt-1">{error}</p>}
    </div>
  );
}
