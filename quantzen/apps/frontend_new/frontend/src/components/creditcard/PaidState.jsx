import { useNavigate } from 'react-router-dom';

export default function PaidState() {
  const navigate = useNavigate();

  return (
    <div className="bg-bank-card rounded-card shadow-card p-8 text-center">
      <div className="w-16 h-16 bg-bank-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg className="w-8 h-8 text-bank-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h3 className="text-lg font-bold text-bank-text mb-2">Card Fully Paid!</h3>
      <p className="text-bank-muted text-sm mb-6">
        No outstanding balance. Your card is fully paid.
      </p>
      <button
        onClick={() => navigate('/dashboard')}
        className="h-11 px-6 bg-navy text-white font-semibold rounded-lg hover:bg-navy/90 transition-colors"
      >
        Back to Dashboard
      </button>
    </div>
  );
}
