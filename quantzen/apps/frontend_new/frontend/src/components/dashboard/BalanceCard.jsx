import { formatINR, formatDate } from '../../lib/format';

export default function BalanceCard({ data }) {
  return (
    <div className="bg-navy rounded-card shadow-card p-6 text-white">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-white/60 text-xs uppercase tracking-wider">Savings Account</p>
          <p className="text-white/80 text-sm mt-0.5">{data.customerId}</p>
        </div>
        <span className="bg-bank-success/20 text-green-300 text-xs font-medium px-2.5 py-1 rounded-full border border-green-400/30">
          Active
        </span>
      </div>

      <div className="mb-4">
        <p className="text-white/60 text-xs mb-1">Available Balance</p>
        <p className="text-3xl sm:text-4xl font-bold tracking-tight">{formatINR(data.balance)}</p>
      </div>

      <div className="border-t border-white/10 pt-4 flex items-center justify-between">
        <div>
          <p className="text-white/50 text-xs">Account Holder</p>
          <p className="text-white text-sm font-medium mt-0.5">{data.fullName}</p>
        </div>
        {data.lastLoginAt && (
          <div className="text-right">
            <p className="text-white/50 text-xs">Last Login</p>
            <p className="text-white/70 text-xs mt-0.5">{formatDate(data.lastLoginAt)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
