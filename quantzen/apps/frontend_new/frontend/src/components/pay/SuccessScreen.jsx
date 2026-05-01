import { useNavigate } from 'react-router-dom';
import { formatINR } from '../../lib/format';

export default function SuccessScreen({ reference, beneficiary, amount, method, newBalance, onReset }) {
  const navigate = useNavigate();

  return (
    <div className="bg-bank-card rounded-card shadow-card p-8 text-center max-w-md mx-auto">
      {/* Success icon */}
      <div className="w-16 h-16 bg-bank-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg className="w-8 h-8 text-bank-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </div>

      <h2 className="text-xl font-bold text-bank-text mb-1">Transfer Successful!</h2>
      <p className="text-bank-muted text-sm mb-6">Your money is on its way</p>

      <div className="rounded-lg border border-bank-border overflow-hidden text-left mb-6">
        {[
          { label: 'Beneficiary', value: beneficiary },
          { label: 'Amount', value: formatINR(amount) },
          { label: 'Method', value: method },
          { label: 'New Balance', value: formatINR(newBalance) },
          { label: 'Reference', value: reference },
        ].map(({ label, value }, i) => (
          <div
            key={i}
            className={`flex items-center justify-between px-4 py-3 text-sm ${
              i < 4 ? 'border-b border-bank-border' : ''
            } ${i % 2 === 0 ? 'bg-bank-bg' : 'bg-white'}`}
          >
            <span className="text-bank-muted">{label}</span>
            <span className={`font-medium ${label === 'Reference' ? 'font-mono text-xs text-bank-muted' : 'text-bank-text'}`}>
              {value}
            </span>
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <button
          onClick={onReset}
          className="flex-1 h-11 border border-navy text-navy bg-white font-semibold rounded-lg hover:bg-navy/5 transition-colors"
        >
          New Transfer
        </button>
        <button
          onClick={() => navigate('/dashboard')}
          className="flex-1 h-11 bg-navy text-white font-semibold rounded-lg hover:bg-navy/90 transition-colors"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}
