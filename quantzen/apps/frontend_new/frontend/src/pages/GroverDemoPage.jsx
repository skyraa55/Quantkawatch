import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import useBankStore, { delay } from '../store/bankStore';
import {
  loginWithDemoMpinIdentifierAdapter,
  runGroverMpinAttackAdapter,
  resolveDemoCustomerAdapter,
} from '../api/adapters/frontendCompat';

export default function GroverDemoPage() {
  const navigate = useNavigate();
  const loginWithCustomerId = useBankStore((state) => state.loginWithCustomerId);

  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [showOutcomeModal, setShowOutcomeModal] = useState(false);

  const runDemo = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    const value = identifier.trim();
    if (!value) {
      setError('Customer email or ID is required');
      return;
    }

    setLoading(true);
    await delay(600);

    const resolved = await resolveDemoCustomerAdapter(value);
    if (!resolved.ok || !resolved.data?.customer?.customerId) {
      setLoading(false);
      setError(resolved.message || 'Demo customer not found');
      return;
    }

    const customerId = resolved.data.customer.customerId;
    const attack = await runGroverMpinAttackAdapter(customerId);
    if (!attack.ok) {
      setLoading(false);
      setError(attack.message || 'Unable to run Grover demo attack');
      return;
    }

    const attackResult = attack.data?.result;
    setResult(attackResult || null);
    setShowOutcomeModal(true);
    const guessedMpin = attackResult?.guessedMpin;
    if (!guessedMpin) {
      setLoading(false);
      if (attackResult?.notes === 'CUSTOMER_PROTECTED_BY_QUANTZEN') {
        setError('Attack blocked by QuantZen protection. The active credential is protected and cannot be matched by vulnerable MPIN search.');
      } else {
        setError('MPIN was not guessed in this demo run.');
      }
      return;
    }

    const auth = await loginWithDemoMpinIdentifierAdapter(value, guessedMpin);
    if (!auth.ok) {
      setLoading(false);
      setError(auth.message || 'Unable to login with guessed MPIN');
      return;
    }

    const session = await loginWithCustomerId(auth.data?.customerId, value);
    setLoading(false);
    if (!session.ok) {
      setError(session.message || 'Unable to initialize dashboard session');
      return;
    }

    navigate('/dashboard', { state: { groverDemo: true, customerId: auth.data?.customerId } });
  };

  return (
    <AuthLayout>
      <div className="mb-10">
        <h2 className="font-headline text-3xl font-black text-slate-900 mb-2 tracking-tight">Grover MPIN Demo</h2>
        <p className="text-sm text-slate-500 font-medium">
          Controlled simulation for demo customers only. This flow auto-continues to dashboard on success.
        </p>
      </div>

      <form onSubmit={runDemo} className="space-y-5">
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-0.5">Customer Email or ID</label>
          <div className="relative">
            <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-slate-300">
              alternate_email
            </span>
            <input
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setError(''); }}
              placeholder="name@email.com or FB-XXXX-0000"
              className="w-full rounded-2xl border-2 border-transparent bg-slate-50/50 py-4 pl-12 pr-4 text-sm font-bold text-slate-900 outline-none transition-all focus:border-primary/20 focus:bg-white focus:shadow-xl"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-bold text-red-600 flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs space-y-1">
            <p><b>Customer:</b> {result.customerId}</p>
            <p><b>Status:</b> {result.success ? 'Success' : 'Failed'}</p>
            <p><b>Guessed MPIN:</b> {result.guessedMpin || 'N/A'}</p>
            <p><b>Probability:</b> {result.probability}</p>
            <p><b>Iterations:</b> {result.iterations}</p>
            <p><b>Time:</b> {result.durationMs} ms</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="brand-gradient mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-5 text-sm font-black text-white shadow-orange-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
        >
          {loading ? 'Running Grover Demo...' : 'Run Demo and Open Dashboard'}
        </button>
      </form>

      <div className="mt-10 text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
        <Link to="/login" className="hover:text-primary transition">Back to Login</Link>
      </div>

      {showOutcomeModal && result && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-8 shadow-2xl border border-slate-100">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl font-black text-slate-900">
                  {result.notes === 'CUSTOMER_PROTECTED_BY_QUANTZEN' ? 'Attack Blocked by QuantZen' : 'Grover Demo Result'}
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  {result.notes === 'CUSTOMER_PROTECTED_BY_QUANTZEN'
                    ? 'Protection is active. Vulnerable MPIN search does not produce usable credential material.'
                    : 'Controlled simulator result for vulnerable MPIN search.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOutcomeModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-100 p-4 text-sm space-y-2">
              <p><b>Customer:</b> {result.customerId}</p>
              <p><b>Status:</b> {result.success ? 'Success' : 'Blocked/Failed'}</p>
              <p><b>Guessed MPIN:</b> {result.guessedMpin || 'N/A'}</p>
              <p><b>Probability:</b> {result.probability}</p>
              <p><b>Iterations:</b> {result.iterations}</p>
              <p><b>Time:</b> {result.durationMs} ms</p>
              {result.notes ? <p><b>Reason:</b> {result.notes}</p> : null}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowOutcomeModal(false)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              {result.guessedMpin ? (
                <button
                  type="button"
                  onClick={() => setShowOutcomeModal(false)}
                  className="flex-1 rounded-xl brand-gradient px-4 py-3 text-xs font-black uppercase tracking-widest text-white"
                >
                  Continue Login
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
