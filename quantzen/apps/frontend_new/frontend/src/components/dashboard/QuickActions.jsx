import { useNavigate } from 'react-router-dom';
import { formatINR } from '../../lib/format';

export default function QuickActions({ creditCardOutstanding, creditCardMin }) {
  const navigate = useNavigate();

  return (
    <div className="bg-bank-card rounded-card shadow-card p-6">
      <h3 className="text-sm font-semibold text-bank-muted uppercase tracking-wider mb-4">Quick Actions</h3>
      <div className="space-y-3">
        <button
          onClick={() => navigate('/pay')}
          className="w-full flex items-center gap-3 p-3 rounded-lg border border-bank-border hover:border-vivid-blue hover:bg-vivid-blue/5 transition-colors group"
        >
          <div className="w-9 h-9 bg-vivid-blue/10 rounded-lg flex items-center justify-center group-hover:bg-vivid-blue/20 transition-colors">
            <svg className="w-5 h-5 text-vivid-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-bank-text">Fund Transfer</p>
            <p className="text-xs text-bank-muted">Send money via IMPS / NEFT / UPI</p>
          </div>
        </button>

        <button
          onClick={() => navigate('/credit-card')}
          className="w-full flex items-center gap-3 p-3 rounded-lg border border-bank-border hover:border-navy hover:bg-navy/5 transition-colors group"
        >
          <div className="w-9 h-9 bg-navy/10 rounded-lg flex items-center justify-center group-hover:bg-navy/20 transition-colors">
            <svg className="w-5 h-5 text-navy" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-bank-text">Credit Card Payment</p>
            <p className="text-xs text-bank-muted">
              Outstanding: {formatINR(creditCardOutstanding)} · Min: {formatINR(creditCardMin)}
            </p>
          </div>
        </button>

        <button
          onClick={() => navigate('/debit-card')}
          className="w-full flex items-center gap-3 p-3 rounded-lg border border-bank-border hover:border-emerald-500 hover:bg-emerald-50 transition-colors group"
        >
          <div className="w-9 h-9 bg-emerald-100 rounded-lg flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
            <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 11h16M4 17h8" />
            </svg>
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-bank-text">Debit Card Payment</p>
            <p className="text-xs text-bank-muted">Device-bound protected debit flow</p>
          </div>
        </button>
      </div>
    </div>
  );
}
