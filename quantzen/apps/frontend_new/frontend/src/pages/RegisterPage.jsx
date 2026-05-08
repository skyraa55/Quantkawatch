import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import useBankStore, { delay } from '../store/bankStore';
import { registerDemoCustomerAdapter, registerDemoCustomerWithMpinAdapter } from '../api/adapters/frontendCompat';

export default function RegisterPage() {
  const navigate = useNavigate();
  const register = useBankStore((state) => state.register);

  const [form, setForm] = useState({ fullName: '', email: '', mobile: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pendingCustomerId, setPendingCustomerId] = useState('');
  const [demoProfileReady, setDemoProfileReady] = useState(false);
  const [mpinForm, setMpinForm] = useState({ mpin: '', confirmMpin: '' });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Full Name is required';
    else if (form.fullName.trim().length < 3) next.fullName = 'Name too short';

    if (!form.email.trim()) next.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Invalid email format';

    if (!form.mobile.trim()) next.mobile = 'Mobile number is required';
    else if (!/^\d{10}$/.test(form.mobile)) next.mobile = 'Must be exactly 10 digits';

    if (!form.password) next.password = 'Password is required';
    else if (form.password.length < 8) next.password = 'Minimum 8 characters';
    
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    await delay(1200);
    const result = await register(form);
    setLoading(false);

    if (result.ok) {
      const customerId = result.data.customerId;
      setDemoProfileReady(false);
      const registration = await registerDemoCustomerAdapter({
        customerId,
        fullName: form.fullName,
        email: form.email,
        phone: form.mobile,
        password: form.password,
      });
      if (!registration.ok) {
        setErrors({ api: registration.message || 'Demo profile registration failed. Please retry registration.' });
        return;
      }
      setPendingCustomerId(customerId);
      setDemoProfileReady(true);
    } else {
      setErrors({ api: result.message });
    }
  };

  const handleMpinSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!/^\d{4}$/.test(mpinForm.mpin)) next.mpin = 'MPIN must be exactly 4 digits';
    if (mpinForm.confirmMpin !== mpinForm.mpin) next.confirmMpin = 'MPIN values do not match';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    setLoading(true);
    const res = await registerDemoCustomerWithMpinAdapter({
      customerId: pendingCustomerId,
      fullName: form.fullName,
      email: form.email,
      phone: form.mobile,
      password: form.password,
      mpin: mpinForm.mpin,
    });
    setLoading(false);

    if (!res.ok) {
      setErrors({ api: res.message || 'Unable to set MPIN for demo customer.' });
      return;
    }
    navigate('/dashboard', { state: { newAccount: true, customerId: pendingCustomerId } });
  };

  if (pendingCustomerId) {
    return (
      <AuthLayout>
        <div className="mb-10">
          <h2 className="font-headline text-3xl font-black text-slate-900 mb-2 tracking-tight">Registration Completed</h2>
          <p className="text-sm text-slate-500 font-medium">Secure your account with a 4-digit MPIN.</p>
        </div>
        <div className="mb-8 rounded-2xl bg-blue-50 border border-blue-100 p-5 text-[11px] font-bold text-blue-700 leading-relaxed">
          Customer ID: <span className="font-black">{pendingCustomerId}</span>
        </div>
        <form onSubmit={handleMpinSubmit} className="space-y-5">
          <Field icon="dialpad" label="Set 4-digit MPIN" name="mpin" value={mpinForm.mpin} onChange={(e) => setMpinForm((prev) => ({ ...prev, mpin: e.target.value.replace(/\\D/g, '').slice(0, 4) }))} error={errors.mpin} placeholder="••••" maxLength={4} />
          <Field icon="verified_user" label="Confirm MPIN" name="confirmMpin" value={mpinForm.confirmMpin} onChange={(e) => setMpinForm((prev) => ({ ...prev, confirmMpin: e.target.value.replace(/\\D/g, '').slice(0, 4) }))} error={errors.confirmMpin} placeholder="••••" maxLength={4} />
          {errors.api && <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600">{errors.api}</div>}
          {!demoProfileReady && (
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold text-amber-700">
              Finalizing secure customer profile. Please wait before setting MPIN.
            </div>
          )}
          <button type="submit" disabled={loading || !demoProfileReady} className="brand-gradient mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60">
            {loading ? 'Securing...' : !demoProfileReady ? 'Preparing Profile...' : 'Set MPIN and Continue'}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="mb-10">
        <h2 className="font-headline text-3xl font-black text-slate-900 mb-2 tracking-tight">Create Account</h2>
        <p className="text-sm text-slate-500 font-medium">Join the FAKEBANK Simulator network.</p>
      </div>

      <div className="mb-8 rounded-2xl bg-blue-50 border border-blue-100 p-5 text-[11px] font-bold text-blue-700 leading-relaxed flex gap-4">
        <span className="material-symbols-outlined text-[20px] shrink-0 text-blue-500">info</span>
        <span>A unique <b>Alphanumeric Customer ID</b> will be generated for your secure session after registration.</span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field icon="badge" label="Full Name" name="fullName" value={form.fullName} onChange={handleChange} error={errors.fullName} placeholder="John Doe" />
        <Field icon="mail" label="Email Address" name="email" type="email" value={form.email} onChange={handleChange} error={errors.email} placeholder="name@email.com" />
        
        <div className="grid gap-5 md:grid-cols-2">
          <Field icon="phone_iphone" label="Mobile" name="mobile" type="tel" value={form.mobile} onChange={handleChange} error={errors.mobile} placeholder="10-digit" maxLength={10} />
          <Field 
            icon="lock" label="Password" name="password" 
            type={showPassword ? 'text' : 'password'} 
            value={form.password} onChange={handleChange} 
            error={errors.password} placeholder="8+ chars"
            onToggle={() => setShowPassword(!showPassword)}
            visible={showPassword}
          />
        </div>

        {errors.api && (
          <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600">
            {errors.api}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
        >
          {loading ? 'Provisioning...' : (
            <>
              Register Now 
              <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-10 text-center">
        <Link to="/login" className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-primary transition">Already have an account? <span className="text-primary hover:underline">Login</span></Link>
      </div>
    </AuthLayout>
  );
}

function Field({ label, icon, type = 'text', name, value, onChange, placeholder, error, maxLength, onToggle, visible }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-0.5">{label}</label>
      <div className="relative group">
        <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-slate-300 group-focus-within:text-primary transition-colors">
          {icon}
        </span>
        <input
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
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
