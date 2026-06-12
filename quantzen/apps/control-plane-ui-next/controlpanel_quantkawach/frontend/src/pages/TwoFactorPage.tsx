import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { useAppStore } from '../store';

export default function TwoFactorPage() {
  const { setAuthStep, userEmail } = useAppStore();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(59);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleChange = (idx: number, val: string) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) inputs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) inputs.current[idx - 1]?.focus();
  };

  const handleVerify = () => {
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter all 6 digits.'); return; }
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      // Accept any 6-digit code for simulation
      setAuthStep('device-trust');
    }, 1200);
  };

  const handleResend = () => { setTimer(59); setOtp(['', '', '', '', '', '']); };

  return (
    <div className="min-h-screen flex flex-col bg-surface-container-low">
      {/* Header */}
      <header className="w-full sticky top-0 bg-gray-50 z-50">
        <div className="flex justify-between items-center max-w-7xl mx-auto px-8 h-16">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="QuantKawach" className="h-8 w-auto rounded-lg" />
          </div>
          <div className="hidden md:flex gap-8 items-center">
            <span className="text-gray-500 text-sm font-medium">Security Portal</span>
          </div>
        </div>
      </header>

      {/* Background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -right-[10%] w-[40%] h-[60%] bg-surface-container-high rounded-full blur-[120px] opacity-40" />
        <div className="absolute -bottom-[20%] -left-[10%] w-[50%] h-[70%] bg-gradient-to-r from-primary to-primary-container-fixed-dim rounded-full blur-[160px] opacity-20" />
      </div>

      {/* 2FA Card */}
      <main className="flex-grow flex items-center justify-center px-6 py-12">
        <div className="relative w-full max-w-md bg-surface-container-lowest rounded-[2rem] p-10 shadow-modal">
          <div className="flex flex-col items-center text-center space-y-6">
            {/* Icon */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-primary to-primary-container-container flex items-center justify-center shadow-lg shadow-primary/20">
              <span className="material-symbols-outlined text-on-primary" style={{ fontSize: 32, fontVariationSettings: "'FILL' 1" }}>shield_person</span>
            </div>

            {/* Text */}
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-on-background font-manrope">Two-Factor Authentication</h1>
              <p className="text-on-surface-variant leading-relaxed text-sm">
                Enter the 6-digit code sent to<br />
                <span className="font-semibold text-on-surface">{userEmail || 'your registered device'}</span>
              </p>
            </div>

            {/* OTP Inputs */}
            <div className="flex gap-2 justify-center w-full py-4">
              {[0, 1, 2].map((i) => (
                <input
                  key={i}
                  ref={(el) => { inputs.current[i] = el; }}
                  className="w-12 h-14 text-center text-xl font-bold rounded-2xl bg-surface-container-low border border-gray-100/20 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all otp-input"
                  maxLength={1}
                  type="text"
                  inputMode="numeric"
                  value={otp[i]}
                  onChange={(e) => handleChange(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                />
              ))}
              <div className="w-3" />
              {[3, 4, 5].map((i) => (
                <input
                  key={i}
                  ref={(el) => { inputs.current[i] = el; }}
                  className="w-12 h-14 text-center text-xl font-bold rounded-2xl bg-surface-container-low border border-gray-100/20 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all otp-input"
                  maxLength={1}
                  type="text"
                  inputMode="numeric"
                  value={otp[i]}
                  onChange={(e) => handleChange(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                />
              ))}
            </div>

            {/* Error */}
            {error && <p className="text-sm text-error font-medium">{error}</p>}

            {/* Demo Autofill */}
            <button
              onClick={() => { setOtp(['1', '2', '3', '4', '5', '6']); setError(''); }}
              className="px-3 py-1.5 bg-blue-50 text-primary text-[10px] font-black uppercase tracking-widest rounded-lg border border-blue-100 hover:bg-blue-100 transition-colors"
            >
              Autofill Demo Code
            </button>

            {/* Timer & Resend */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 font-medium text-gray-500 tracking-wider">
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>schedule</span>
                <span className="text-sm">{timer > 0 ? `${timer} SECONDS REMAINING` : 'Code expired'}</span>
              </div>
              <button
                className="text-primary font-semibold text-sm hover:underline transition-all disabled:opacity-40"
                onClick={handleResend}
                disabled={timer > 0}
              >
                Resend Code
              </button>
            </div>

            {/* CTA */}
            <button
              className="btn-primary w-full h-14 flex items-center justify-center gap-2"
              onClick={handleVerify}
              disabled={verifying}
            >
              {verifying ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: 18 }}>progress_activity</span>
                  Verifying...
                </>
              ) : 'Verify'}
            </button>

            {/* Help */}
            <p className="text-xs text-on-surface-variant">
              Having trouble?{' '}
              <button className="text-primary font-medium hover:underline">Contact Support</button>
            </p>
          </div>
          {/* Demo hint */}
          <div className="mt-6 p-3 bg-primary/10 rounded-2xl text-center">
            <p className="text-[10px] text-primary font-semibold uppercase tracking-widest">Demo Mode — Enter any 6 digits to continue</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-gray-200/20 bg-gray-50">
        <div className="flex flex-col md:flex-row justify-between items-center max-w-7xl mx-auto px-8 py-8 gap-4">
          <div className="text-[10px] uppercase tracking-widest font-medium text-gray-400">
            © 2026 QUANTKAWACH SECURE SYSTEMS. ALL RIGHTS RESERVED.
          </div>
          <div className="flex flex-wrap justify-center gap-6">
            {['Privacy Policy', 'Terms of Service', 'Security Audit', 'Regulatory Disclosure'].map((l) => (
              <a key={l} href="#" className="text-[10px] uppercase tracking-widest font-medium text-gray-400 hover:text-primary transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
