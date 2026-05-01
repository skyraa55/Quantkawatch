import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { formatINR, formatMonth, formatRelativeGreeting, formatShortDate } from '../lib/format';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

const QUICK_ACTIONS = [
  { label: 'Send Money', icon: 'send', path: '/payments' },
  { label: 'UPI', icon: 'qr_code_2', path: '/payments' },
  { label: 'Debit Card', icon: 'credit_card_heart', path: '/debit-card' },
  { label: 'Pay Bills', icon: 'receipt_long', path: '/bills' },
  { label: 'Cards', icon: 'credit_card', path: '/cards' },
];

function getMonthlySpendData(transactions) {
  const map = new Map();
  transactions.forEach((txn) => {
    const key = new Date(txn.createdAt).toISOString().slice(0, 7);
    map.set(key, (map.get(key) || 0) + txn.amount);
  });
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([month, amount]) => ({ month, amount }));
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => <div key={item} className="skeleton h-32 rounded-[26px]" />)}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="skeleton h-80 rounded-[26px] xl:col-span-2" />
        <div className="skeleton h-80 rounded-[26px]" />
      </div>
      <div className="skeleton h-80 rounded-[26px]" />
    </div>
  );
}

function SpendingChart({ data }) {
  const width = 640;
  const height = 280;
  const max = Math.max(...data.map((item) => item.amount), 1);
  const points = data.map((item, index) => {
    const x = 50 + (index * (width - 100)) / Math.max(data.length - 1, 1);
    const y = height - 40 - (item.amount / max) * (height - 95);
    return { ...item, x, y };
  });
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

  return (
    <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">Graph</p>
          <h3 className="font-headline text-xl font-black text-slate-950">Spending Trend</h3>
        </div>
        <p className="text-xs text-slate-500">Last 6 months</p>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
        {[0.25, 0.5, 0.75, 1].map((line) => (
          <line
            key={line}
            x1="50"
            x2={width - 45}
            y1={height - 40 - (height - 95) * line}
            y2={height - 40 - (height - 95) * line}
            stroke="rgba(148,163,184,0.2)"
          />
        ))}
        <path d={path} fill="none" stroke="#2554c7" strokeWidth="4" strokeLinecap="round" />
        {points.map((point) => (
          <g key={point.month}>
            <circle cx={point.x} cy={point.y} r="5.5" fill="#1E3A8A" />
            <text x={point.x} y={height - 14} textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="600">
              {formatMonth(`${point.month}-01`)}
            </text>
          </g>
        ))}
      </svg>
    </section>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, balance, transactions, creditCard } = useBankStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 700);
    return () => clearTimeout(timer);
  }, []);

  const spendingData = useMemo(() => getMonthlySpendData(transactions), [transactions]);
  const recentTransactions = useMemo(() => transactions.slice(0, 7), [transactions]);
  const loansOutstanding = 230000;

  const actions = (
    <>
      <button
        onClick={() => navigate('/payments')}
        className="brand-gradient rounded-2xl px-4 py-2.5 text-sm font-semibold text-white shadow-blue"
      >
        New Payment
      </button>
      <button
        onClick={() => navigate('/transactions')}
        className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-300"
      >
        View History
      </button>
    </>
  );

  return (
    <AppLayout
      eyebrow="Dashboard"
      title={`${formatRelativeGreeting(user?.fullName)} 👋`}
      actions={actions}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <BalanceCard label="Savings" value={formatINR(balance)} accent="from-blue-600 to-blue-400" />
            <BalanceCard label="Credit" value={formatINR(creditCard.outstanding)} accent="from-slate-800 to-slate-600" />
            <BalanceCard label="Loans" value={formatINR(loansOutstanding)} accent="from-emerald-600 to-teal-500" />
          </section>

          <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">Quick Actions</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => navigate(action.path)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-primary-container"
                >
                  <Icon name={action.icon} className="mb-1 text-2xl" />
                  <p>{action.label}</p>
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SpendingChart data={spendingData} />
            </div>
            <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">Account Snapshot</p>
              <div className="mt-4 space-y-3 text-sm">
                <SnapshotRow label="Customer ID" value={user?.customerId || 'N/A'} />
                <SnapshotRow label="Primary Account" value={user?.accountNumber || '****0000'} />
                <SnapshotRow label="Credit Limit" value={formatINR(creditCard.limit)} />
                <SnapshotRow label="Available Credit" value={formatINR(creditCard.limit - creditCard.outstanding)} />
              </div>
            </section>
          </div>

          <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">Recent Transactions</p>
                <h3 className="font-headline text-xl font-black text-slate-950">Latest Activity</h3>
              </div>
              <Link to="/transactions" className="text-sm font-semibold text-primary-container hover:underline">
                Open full table
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                    <th className="py-3 pr-3">Date</th>
                    <th className="py-3 pr-3">Name</th>
                    <th className="py-3 pr-3">Amount</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((txn) => (
                    <tr key={txn.reference} className="border-b border-slate-100 last:border-none">
                      <td className="py-3 pr-3 text-slate-500">{formatShortDate(txn.createdAt)}</td>
                      <td className="py-3 pr-3 font-medium text-slate-800">{txn.beneficiary || 'Card Payment'}</td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">{formatINR(txn.amount)}</td>
                      <td className="py-3">
                        <span className={txn.status === 'SUCCESS' ? 'chip-success' : 'chip-pending'}>{txn.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

function BalanceCard({ label, value, accent }) {
  return (
    <article className="rounded-[26px] border border-slate-200/60 bg-white/85 p-5 shadow-card">
      <div className={`h-1.5 w-20 rounded-full bg-gradient-to-r ${accent}`} />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{label}</p>
      <p className="mt-2 font-headline text-3xl font-black text-slate-950">{value}</p>
    </article>
  );
}

function SnapshotRow({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{value}</p>
    </div>
  );
}
