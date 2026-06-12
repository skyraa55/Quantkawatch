import { formatINR, formatDate } from '../../lib/format';

function StatusBadge({ status }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-bank-success/10 text-bank-success">
      {status}
    </span>
  );
}

function TypeBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-bank-danger/10 text-bank-danger">
      Debit
    </span>
  );
}

export default function TransactionTable({ transactions }) {
  if (!transactions || transactions.length === 0) {
    return (
      <div className="bg-bank-card rounded-card shadow-card p-8 text-center">
        <div className="w-12 h-12 bg-bank-bg rounded-full flex items-center justify-center mx-auto mb-3">
          <svg className="w-6 h-6 text-bank-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <p className="text-bank-text font-medium text-sm">No transactions yet</p>
        <p className="text-bank-muted text-xs mt-1">Make your first transfer to see it here.</p>
      </div>
    );
  }

  return (
    <div className="bg-bank-card rounded-card shadow-card overflow-hidden">
      <div className="px-6 py-4 border-b border-bank-border">
        <h3 className="text-sm font-semibold text-bank-text">Recent Transactions</h3>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-bank-bg text-bank-muted text-xs uppercase tracking-wider">
              <th className="text-left px-6 py-3 font-medium">Date & Time</th>
              <th className="text-left px-6 py-3 font-medium">Description</th>
              <th className="text-left px-6 py-3 font-medium">Type</th>
              <th className="text-right px-6 py-3 font-medium">Amount</th>
              <th className="text-left px-6 py-3 font-medium">Method</th>
              <th className="text-left px-6 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-bank-border">
            {transactions.map((txn) => (
              <tr key={txn.reference} className="hover:bg-bank-bg/50 transition-colors">
                <td className="px-6 py-4 text-bank-muted whitespace-nowrap">
                  {formatDate(txn.createdAt)}
                </td>
                <td className="px-6 py-4 text-bank-text">
                  {txn.type === 'FUND_TRANSFER'
                    ? `Transfer to ${txn.beneficiary}`
                    : 'Credit Card Payment'}
                </td>
                <td className="px-6 py-4"><TypeBadge /></td>
                <td className="px-6 py-4 text-right font-semibold text-bank-danger whitespace-nowrap">
                  − {formatINR(txn.amount)}
                </td>
                <td className="px-6 py-4 text-bank-muted">{txn.method}</td>
                <td className="px-6 py-4"><StatusBadge status={txn.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <div className="md:hidden divide-y divide-bank-border">
        {transactions.map((txn) => (
          <div key={txn.reference} className="px-4 py-4">
            <div className="flex items-start justify-between mb-1">
              <p className="text-sm font-medium text-bank-text">
                {txn.type === 'FUND_TRANSFER' ? `To ${txn.beneficiary}` : 'Credit Card Payment'}
              </p>
              <p className="text-sm font-semibold text-bank-danger ml-2">− {formatINR(txn.amount)}</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-bank-muted">
              <span>{formatDate(txn.createdAt)}</span>
              <span>·</span>
              <span>{txn.method}</span>
              <span>·</span>
              <StatusBadge status={txn.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
