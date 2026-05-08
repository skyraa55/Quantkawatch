import { useState, type FormEvent } from 'react';
import { useAppStore } from '../store';

export default function RegistrationPage() {
  const { setAuthStep, registerAdminRequest } = useAppStore();
  const [step, setStep] = useState<'form' | 'submitted'>('form');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    organization: '',
    role: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoOpen, setDemoOpen] = useState(true);

  const DEMO_REG = {
    firstName: 'Arjun',
    lastName: 'Kapoor',
    email: 'arjun.k@indibank.com',
    phone: '+91 99887 76655',
    organization: 'IndiBank Solutions',
    role: 'Cybersecurity Manager',
    password: 'Password@123',
    confirmPassword: 'Password@123',
  };

  const autofill = () => {
    setFormData(DEMO_REG);
    setError('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formData.firstName || !formData.email || !formData.password || !formData.phone || !formData.organization) {
      setError('Please fill all required fields.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    registerAdminRequest({
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email,
      phone: formData.phone,
      organization: formData.organization,
      role: formData.role || 'Administrator',
    });
    setStep('submitted');
  };

  if (step === 'submitted') {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-surface-container-low p-6">
        <div className="w-full max-w-md text-center">
          <div className="flex items-center justify-center gap-3 mb-10">
            <img src="/logo.png" alt="QuantKawach" className="h-10 w-auto rounded-2xl" />
          </div>
          <div className="bg-surface-container-lowest rounded-3xl p-10 shadow-modal border border-gray-100">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="material-symbols-outlined text-yellow-600" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}>pending</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-on-surface font-manrope mb-3">Request Submitted</h2>
            <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
              Your admin account request has been submitted successfully. A Super Admin will review your application and grant access.
            </p>
            <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 mb-8 text-left">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-yellow-600 shrink-0" style={{ fontSize: 18 }}>info</span>
                <div>
                  <p className="text-xs font-bold text-yellow-800 mb-1">What happens next?</p>
                  <ul className="text-xs text-yellow-700 space-y-1 list-disc list-inside">
                    <li>Super Admin reviews your request</li>
                    <li>On approval, you'll receive a temporary password</li>
                    <li>You can then log in and access your granted sections</li>
                  </ul>
                </div>
              </div>
            </div>
            <button onClick={() => setAuthStep('login')} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_back</span>
              Back to Sign In
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen w-full bg-surface-container-low py-10 px-4">
      <div className="w-full max-w-2xl mx-auto">
        {/* Logo */}
        <div className="flex items-center justify-center mb-8">
          <img src="/logo.png" alt="QuantKawach" className="h-12 w-auto rounded-2xl" />
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-7 md:p-10 shadow-modal border border-gray-100">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-primary to-primary-container/10 text-primary rounded-full text-xs font-bold uppercase tracking-widest mb-4">
              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>admin_panel_settings</span>
              Admin Access Request
            </div>
            <h2 className="text-2xl font-extrabold text-on-surface tracking-tight mb-2 font-manrope">Create Admin Account</h2>
            <p className="text-on-surface-variant font-medium text-sm">Your request will be reviewed by the Super Admin before activation.</p>
          </div>

          {/* ── Demo Autofill Panel ── */}
          <div className="mb-8 rounded-2xl border border-blue-200 bg-blue-50/50 overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setDemoOpen(!demoOpen)}
              className="w-full flex items-center justify-between px-5 py-3 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary" style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}>experiment</span>
                <span className="text-xs font-black text-primary uppercase tracking-widest">Demo Mode — Rapid Registration</span>
              </div>
              <span className="material-symbols-outlined text-primary" style={{ fontSize: 20 }}>
                {demoOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {demoOpen && (
              <div className="px-5 pb-5 space-y-3 border-t border-blue-100 pt-4">
                <p className="text-[11px] text-blue-700 font-medium leading-relaxed mb-1">
                  Click to pre-fill the form with test data for quick demonstration.
                </p>
                <button
                  type="button"
                  onClick={autofill}
                  className="w-full flex items-center gap-4 bg-white hover:bg-blue-50 border border-blue-200 hover:border-blue-400 rounded-2xl p-4 text-left transition-all group group shadow-sm"
                >
                  <div className="bg-gradient-to-r from-primary to-primary-container/10 p-2.5 rounded-lg flex-shrink-0 group-hover:bg-gradient-to-r from-primary to-primary-container/20 transition-colors">
                    <span className="material-symbols-outlined text-primary" style={{ fontSize: 22, fontVariationSettings: "'FILL' 1" }}>person_add</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-black text-gray-800 mb-0.5">Auto-fill Arjun's Profile</p>
                    <p className="text-[10px] text-gray-500 font-medium leading-relaxed">Fills all required business details & credentials instantly.</p>
                  </div>
                  <span className="material-symbols-outlined text-primary group-hover:translate-x-1 transition-transform" style={{ fontSize: 20 }}>
                    arrow_forward
                  </span>
                </button>
              </div>
            )}
          </div>
          {/* ─────────────────────────────── */}

          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Name row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">First Name <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>person</span>
                  <input name="firstName" type="text" value={formData.firstName} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="John" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Last Name</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>person_outline</span>
                  <input name="lastName" type="text" value={formData.lastName} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="Doe" />
                </div>
              </div>
            </div>

            {/* Contact row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Business Email <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>mail</span>
                  <input name="email" type="email" value={formData.email} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="john@enterprise.com" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Phone Number <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>smartphone</span>
                  <input name="phone" type="tel" value={formData.phone} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="+91 98765 43210" />
                </div>
              </div>
            </div>

            {/* Org row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Organization <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>corporate_fare</span>
                  <input name="organization" type="text" value={formData.organization} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="Your Company Ltd." />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-widets font-bold text-on-surface-variant mb-2 ml-1">Role / Title</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>badge</span>
                  <input name="role" type="text" value={formData.role} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="Security Analyst" />
                </div>
              </div>
            </div>

            {/* Password row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Password <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>lock</span>
                  <input name="password" type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange} className="input-field pl-11 pr-11 text-sm" placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                    <span className="material-symbols-outlined" style={{fontSize: 16}}>{showPassword ? 'visibility_off' : 'visibility'}</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2 ml-1">Confirm Password <span className="text-error">*</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" style={{fontSize: 16}}>lock_reset</span>
                  <input name="confirmPassword" type="password" value={formData.confirmPassword} onChange={handleChange} className="input-field pl-11 text-sm" placeholder="••••••••" />
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 text-sm text-error font-medium bg-error-container/30 px-4 py-3 rounded-2xl border border-error/10">
                <span className="material-symbols-outlined shrink-0" style={{fontSize: 16}}>error</span>
                <span>{error}</span>
              </div>
            )}

            {/* Info notice */}
            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-primary shrink-0" style={{fontSize: 16}}>info</span>
              <p className="text-xs text-blue-700 leading-relaxed">
                Account activation requires Super Admin approval. Once approved, you will receive a temporary password and access to granted features only.
              </p>
            </div>

            <div className="pt-2 space-y-4">
              <button type="submit" className="btn-primary w-full py-3 text-sm">
                Submit Access Request
              </button>
              <p className="text-xs text-center text-on-surface-variant leading-relaxed">
                By submitting, you agree to our <a href="#" className="font-bold hover:text-primary">Terms of Service</a> &amp; <a href="#" className="font-bold hover:text-primary">Privacy Policy</a>
              </p>
            </div>
          </form>
        </div>

        <p className="text-center mt-6 text-sm font-medium text-gray-500">
          Already have credentials?{' '}
          <button onClick={() => setAuthStep('login')} className="text-primary font-bold hover:underline">Sign in</button>
        </p>
      </div>
    </main>
  );
}
