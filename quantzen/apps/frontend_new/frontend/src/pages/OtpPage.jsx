import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import { delay } from '../store/bankStore';

export default function OtpPage() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const identifier = location.state?.identifier;
  const [digits, setDigits]   = useState(['', '', '', '']);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer]     = useState(45);
  const refs = useRef([]);

  const DEMO_OTP = '1234';

  useEffect(() => { if (!identifier) navigate('/login'); }, [identifier, navigate]);
  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer((p) => p - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  const otpValue = useMemo(() => digits.join(''), [digits]);

  const setDigit = (index, raw) => {
    if (!/^\d?$/.test(raw)) return;
    const next = [...digits]; next[index] = raw; setDigits(next); setError('');
    if (raw && index < 3) refs.current[index + 1]?.focus();
  };
  const handleKeyDown = (i, e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus(); };

  const verifyOtp = async (e) => {
    e.preventDefault();
    if (otpValue.length !== 4) { setError('Enter all 4 digits'); return; }
    setLoading(true); await delay(1000); setLoading(false);
    if (otpValue !== DEMO_OTP) { setError('Invalid verification code'); return; }
    navigate('/dashboard');
  };

  return (
    <AuthLayout>
      <div className="mb-10 text-center">
        <h2 className="font-headline text-3xl font-black text-slate-900 mb-2 tracking-tight">Verify Session</h2>
        <p className="text-sm text-slate-500 font-medium">
          A security code was sent to <span className="font-bold text-slate-700 underline underline-offset-4 decoration-primary/30">{identifier}</span>
        </p>
      </div>

      {/* Demo OTP banner */}
      <div className="mb-10 rounded-2xl border border-blue-100 bg-blue-50/50 p-5 text-[11px] font-bold text-blue-800 leading-relaxed group text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <p className="font-black uppercase tracking-widest text-blue-700">Simulator OTP</p>
          <span className="material-symbols-outlined text-[14px] animate-pulse">lock</span>
        </div>
        <p className="text-xl font-black tracking-[0.5em] text-blue-900 mb-3 ml-[0.5em]">{DEMO_OTP}</p>
        <button
          type="button"
          onClick={() => setDigits(DEMO_OTP.split(''))}
          className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:underline"
        >
          Auto-fill OTP →
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600 text-center">
          {error}
        </div>
      )}

      <form onSubmit={verifyOtp} className="space-y-10">
        <div className="flex items-center justify-center gap-4">
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(n) => { refs.current[i] = n; }}
              type="text"
              inputMode="numeric"
              value={digit}
              maxLength={1}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className={`h-16 w-14 md:h-20 md:w-16 rounded-2xl border-2 text-center text-3xl font-black outline-none transition-all duration-300 ${
                error
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : digit
                  ? 'border-primary bg-primary/5 text-slate-900 shadow-xl shadow-orange-500/5'
                  : 'border-transparent bg-slate-50 text-slate-900 focus:border-primary/30 focus:bg-white focus:shadow-2xl'
              }`}
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
        >
          {loading ? 'Verifying...' : (
            <>
              Verify Session 
              <span className="material-symbols-outlined text-[20px]">verified</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-10 text-center">
        {timer > 0 ? (
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[16px] animate-spin">sync</span>
            Wait {timer}s for new code
          </p>
        ) : (
          <button
            type="button"
            onClick={() => { setTimer(45); setDigits(['', '', '', '']); refs.current[0]?.focus(); }}
            className="text-[10px] font-black text-primary hover:underline uppercase tracking-widest"
          >
            Resend Verification Code
          </button>
        )}
      </div>
    </AuthLayout>
  );
}
