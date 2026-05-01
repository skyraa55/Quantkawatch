import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import useBankStore from '../store/bankStore';
import { delay } from '../store/bankStore';
import { useToast } from '../hooks/use-toast';

const PASSWORD_RULES = [
  { label: 'At least 8 characters',    test: (p) => p.length >= 8 },
  { label: 'At most 32 characters',    test: (p) => p.length <= 32 },
  { label: 'One uppercase letter (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: (p) => /[a-z]/.test(p) },
  { label: 'One digit (0-9)',           test: (p) => /[0-9]/.test(p) },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const register = useBankStore((s) => s.register);

  const [form, setForm] = useState({ fullName: '', email: '', mobile: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.fullName || form.fullName.length < 2 || !/^[A-Za-z\s]+$/.test(form.fullName))
      errs.fullName = 'Full name must be 2+ characters, letters only';
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errs.email = 'Please enter a valid email address';
    if (!form.mobile || !/^[6-9]\d{9}$/.test(form.mobile))
      errs.mobile = 'Enter a valid 10-digit Indian mobile number';
    if (!PASSWORD_RULES.every((r) => r.test(form.password)))
      errs.password = 'Password must meet all requirements';
    if (form.password !== form.confirmPassword)
      errs.confirmPassword = 'Passwords do not match';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setLoading(true);
    await delay(1000);
    const result = await register(form);
    setLoading(false);
    if (!result.ok) {
      setErrors((prev) => ({ ...prev, email: result.message }));
      return;
    }
    toast({
      title: 'Account created',
      description: `Your Customer ID is ${result.data.customerId}. Use it on login.`,
    });
    navigate('/otp', { state: { identifier: result.data.customerId } });
  };

  const allRulesMet = PASSWORD_RULES.every((r) => r.test(form.password));

  return (
    <AuthLayout>
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-7">
        <div className="h-1.5 w-12 rounded-full bg-primary-container" />
        <div className="h-1.5 w-12 rounded-full bg-surface-container-high" />
        <span className="ml-2 text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Step 1 of 2</span>
      </div>

      <div className="mb-6">
        <h2 className="text-2xl font-bold text-on-surface tracking-tight mb-1 font-headline">Create Your Account</h2>
        <p className="text-on-surface-variant text-sm">Open your Fake Bank savings account in minutes.</p>
      </div>

      <div className="mb-5 rounded-lg border border-primary-fixed-dim bg-primary-fixed/30 p-3 text-xs text-on-primary-fixed">
        Customer ID is auto-generated after registration and used for login.
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Full Name */}
        <Field
          icon="badge"
          label="Full Name"
          name="fullName"
          value={form.fullName}
          onChange={handleChange}
          error={errors.fullName}
          placeholder="Rahul Sharma"
          autoComplete="name"
        />

        {/* Email */}
        <Field
          icon="mail"
          label="Email Address"
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
          placeholder="rahul@example.com"
          autoComplete="email"
        />

        {/* Mobile */}
        <Field
          icon="phone_iphone"
          label="Mobile Number"
          name="mobile"
          type="tel"
          value={form.mobile}
          onChange={handleChange}
          error={errors.mobile}
          placeholder="9876543210"
          maxLength={10}
        />

        {/* Password */}
        <div>
          <Field
            icon="lock"
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            placeholder="Min. 8 characters"
            autoComplete="new-password"
            onToggleVisibility={() => setShowPassword((prev) => !prev)}
            visible={showPassword}
          />
          {form.password && (
            <div className="mt-3 p-3 bg-surface-container-low rounded-lg space-y-1.5">
              {PASSWORD_RULES.map((rule) => (
                <div key={rule.label} className="flex items-center gap-2 text-xs">
                  <span className={`material-symbols-outlined text-sm ${rule.test(form.password) ? 'text-success' : 'text-outline'}`}>
                    {rule.test(form.password) ? 'check_circle' : 'radio_button_unchecked'}
                  </span>
                  <span className={rule.test(form.password) ? 'text-success font-medium' : 'text-on-surface-variant'}>
                    {rule.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Confirm Password */}
        <Field
          icon="lock_reset"
          label="Confirm Password"
          name="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          value={form.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          placeholder="Re-enter password"
          autoComplete="new-password"
          onToggleVisibility={() => setShowConfirmPassword((prev) => !prev)}
          visible={showConfirmPassword}
        />

        {/* Consent */}
        <div className="flex items-start gap-3 bg-surface-container p-4 rounded-lg">
          <input
            type="checkbox"
            required
            className="w-4 h-4 rounded border-outline-variant text-primary-container focus:ring-primary-container mt-0.5"
          />
          <label className="text-[11px] text-on-surface-variant leading-relaxed">
            I agree to create my Fake Bank account and confirm that the details provided are accurate.
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full brand-gradient text-white py-4 px-6 rounded-lg font-bold text-sm shadow-md hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
              </svg>
              Creating Account…
            </>
          ) : (
            <>
              Create Account
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-6">
        Already have an account?{' '}
        <Link to="/login" className="text-primary-container font-semibold hover:underline">
          Login
        </Link>
      </p>
    </AuthLayout>
  );
}

function Field({
  icon,
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  maxLength,
  onToggleVisibility,
  visible,
}) {
  const canToggleVisibility = typeof onToggleVisibility === 'function' && name.toLowerCase().includes('password');

  return (
    <div className="space-y-2">
      <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-1">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-outline">
            {icon}
          </span>
        )}
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          className={`w-full ${icon ? 'pl-12' : 'pl-4'} ${canToggleVisibility ? 'pr-12' : 'pr-4'} py-4 bg-surface-container-highest border-none rounded-lg
            text-on-surface text-sm outline-none transition-all placeholder:text-outline
            ${error ? 'ring-2 ring-error' : 'focus:ring-2 focus:ring-primary-container'}`}
        />
        {canToggleVisibility && (
          <button
            type="button"
            onClick={onToggleVisibility}
            className="absolute right-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-outline hover:text-primary-container"
            aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          >
            {visible ? 'visibility_off' : 'visibility'}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-error ml-1">{error}</p>}
    </div>
  );
}
