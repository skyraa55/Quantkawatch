import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import useBankStore, { delay } from '../store/bankStore';
import { DEMO_CREDENTIALS } from '../data/mockData';

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useBankStore((state) => state.login);

  const [form, setForm] = useState({ customerId: '', password: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.customerId.trim()) nextErrors.customerId = 'Customer ID is required';
    if (!form.password.trim()) nextErrors.password = 'Password is required';
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    await delay(900);
    const result = await login(form.customerId.trim(), form.password.trim());
    setLoading(false);

    if (!result.ok) {
      setApiError(result.message);
      return;
    }

    navigate('/otp', { state: { identifier: form.customerId.trim() } });
  };

  return (
    <AuthLayout>
      <div className="mb-8 flex items-center gap-2">
        <div className="h-1.5 w-14 rounded-full bg-primary-container" />
        <div className="h-1.5 w-14 rounded-full bg-slate-200" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Step 1 of 2</p>
      </div>

      <h2 className="font-headline text-3xl font-black text-slate-950">Welcome Back</h2>
      <p className="mt-2 text-sm text-slate-600">Use your Customer ID and password to begin secure login.</p>

      <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs text-slate-700">
        <p className="font-semibold text-primary-container">Demo Access</p>
        <p className="mt-1 font-mono">{DEMO_CREDENTIALS.customerId} / {DEMO_CREDENTIALS.password}</p>
        <button
          type="button"
          onClick={() => setForm({ customerId: DEMO_CREDENTIALS.customerId, password: DEMO_CREDENTIALS.password })}
          className="mt-2 text-[11px] font-semibold text-primary-container hover:underline"
        >
          Auto-fill credentials
        </button>
      </div>

      {apiError && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <Field
          label="Customer ID"
          icon="person"
          value={form.customerId}
          onChange={(value) => setField('customerId', value)}
          placeholder="FB-2024-00042"
          error={errors.customerId}
        />

        <Field
          label="Password"
          icon="lock"
          type="password"
          value={form.password}
          onChange={(value) => setField('password', value)}
          placeholder="Your password"
          error={errors.password}
        />

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient mt-2 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-semibold text-white shadow-blue transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Authenticating
            </>
          ) : (
            <>
              Login
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between text-sm">
        <button type="button" className="text-slate-500 hover:text-primary-container hover:underline">Forgot Password</button>
        <Link to="/register" className="font-semibold text-primary-container hover:underline">Create account</Link>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">OTP Step</p>
        <p className="mt-1 text-xs text-slate-600">After login you will verify with OTP before entering dashboard.</p>
      </div>
    </AuthLayout>
  );
}

function Field({ label, icon, type = 'text', value, onChange, placeholder, error }) {
  return (
    <div>
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</label>
      <div className="relative">
        <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-2xl border bg-white py-3.5 pl-12 pr-4 text-sm text-slate-800 outline-none transition ${
            error ? 'border-red-300 ring-4 ring-red-100' : 'border-slate-200 focus:border-primary-container focus:ring-4 focus:ring-blue-100'
          }`}
        />
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
