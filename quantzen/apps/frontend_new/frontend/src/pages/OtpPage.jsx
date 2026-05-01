import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import { DEMO_CREDENTIALS } from '../data/mockData';
import { delay } from '../store/bankStore';

export default function OtpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const identifier = location.state?.identifier;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(45);
  const refs = useRef([]);

  useEffect(() => {
    if (!identifier) navigate('/login');
  }, [identifier, navigate]);

  useEffect(() => {
    if (timer <= 0) return undefined;
    const id = setInterval(() => setTimer((prev) => prev - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  const otpValue = useMemo(() => digits.join(''), [digits]);

  const setDigit = (index, rawValue) => {
    if (!/^\d?$/.test(rawValue)) return;
    const next = [...digits];
    next[index] = rawValue;
    setDigits(next);
    setError('');
    if (rawValue && index < 5) refs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (otpValue.length !== 6) {
      setError('Enter all 6 digits');
      return;
    }

    setLoading(true);
    await delay(800);
    setLoading(false);

    if (otpValue !== DEMO_CREDENTIALS.otp) {
      setError('Invalid OTP. Use demo OTP for simulator login.');
      return;
    }

    navigate('/dashboard');
  };

  return (
    <AuthLayout>
      <div className="mb-8 flex items-center gap-2">
        <div className="h-1.5 w-14 rounded-full bg-primary-container" />
        <div className="h-1.5 w-14 rounded-full bg-primary-container" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Step 2 of 2</p>
      </div>

      <h2 className="font-headline text-3xl font-black text-slate-950">Enter OTP</h2>
      <p className="mt-2 text-sm text-slate-600">Confirm your secure session for {identifier || 'customer'}.</p>

      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <p className="font-semibold">Demo OTP: {DEMO_CREDENTIALS.otp}</p>
        <button
          type="button"
          onClick={() => setDigits(DEMO_CREDENTIALS.otp.split(''))}
          className="mt-1 text-[11px] font-semibold hover:underline"
        >
          Auto-fill OTP
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <form className="mt-6" onSubmit={verifyOtp}>
        <div className="flex items-center justify-center gap-2 sm:gap-3">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(node) => { refs.current[index] = node; }}
              type="text"
              value={digit}
              maxLength={1}
              onChange={(event) => setDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              className="h-14 w-11 rounded-2xl border border-slate-200 bg-white text-center text-xl font-bold text-slate-900 outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-semibold text-white shadow-blue transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Verifying OTP
            </>
          ) : (
            <>
              Verify
              <span className="material-symbols-outlined text-base">verified</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-4 text-center text-sm text-slate-500">
        {timer > 0 ? (
          <p>Resend OTP in {timer}s</p>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTimer(45);
              setDigits(['', '', '', '', '', '']);
              refs.current[0]?.focus();
            }}
            className="font-semibold text-primary-container hover:underline"
          >
            Resend OTP
          </button>
        )}
      </div>
    </AuthLayout>
  );
}
