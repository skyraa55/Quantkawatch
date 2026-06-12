import { Link } from 'react-router-dom';
import useBankStore from '../store/bankStore';
import { formatDate, formatINR } from '../lib/format';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function AccountsPage() {
  const { user, balance, creditCard, transactions, billers } = useBankStore();

  const lastTxn = transactions[0];
  const thirtyDaysAgo = Date.now() - 30 * 864e5;
  const recentSpend = transactions
    .filter((t) => new Date(t.createdAt).getTime() >= thirtyDaysAgo)
    .reduce((s, t) => s + t.amount, 0);

  const utilization = Math.round((creditCard.outstanding / creditCard.limit) * 100);
  const nextBill = billers?.length
    ? [...billers].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0]
    : null;

  return (
    <div className="animate-fade-up space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Savings Balance</p>
          <p className="text-3xl font-black text-slate-900 mt-2">{formatINR(balance)}</p>
          <div className="mt-4 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 w-full rounded-full" />
          </div>
        </div>
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Credit Outstanding</p>
          <p className="text-3xl font-black text-red-600 mt-2">{formatINR(creditCard.outstanding)}</p>
          <div className="mt-4 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-red-500 rounded-full" style={{ width: `${utilization}%` }} />
          </div>
        </div>
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">30-Day Velocity</p>
          <p className="text-3xl font-black text-slate-900 mt-2">{formatINR(recentSpend)}</p>
          <div className="mt-4 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary w-1/4 rounded-full" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-3">
        {/* Main Content */}
        <div className="xl:col-span-2 space-y-8">
          <section className="rounded-[2.5rem] bg-white p-8 md:p-10 border border-slate-100 shadow-sm">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 mb-8">Savings Account</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                { label: 'Account Holder', value: user?.fullName },
                { label: 'Account Number', value: user?.accountNumber, mono: true },
                { label: 'Customer ID', value: user?.customerId, mono: true },
                { label: 'Primary Branch', value: user?.branch || 'Digital Branch' },
              ].map(({ label, value, mono }) => (
                <div key={label} className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
                  <p className={`text-sm font-bold text-slate-900 ${mono ? 'font-mono tracking-tighter' : ''}`}>{value}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2.5rem] bg-white p-8 md:p-10 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-900">Credit Account</h3>
              <Link to="/cards" className="text-[10px] font-black text-primary uppercase tracking-widest">Manage Card →</Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                { label: 'Card Limit', value: formatINR(creditCard.limit) },
                { label: 'Available Limit', value: formatINR(creditCard.limit - creditCard.outstanding) },
                { label: 'Min Amount Due', value: formatINR(creditCard.minDue) },
                { label: 'Account Status', value: creditCard.frozen ? 'FROZEN' : 'ACTIVE' },
              ].map(({ label, value }) => (
                <div key={label} className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
                  <p className="text-sm font-black text-slate-900">{value}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-8">
          <section className="rounded-[2.5rem] bg-slate-900 p-8 md:p-10 text-white shadow-2xl relative overflow-hidden">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative z-10 flex items-center gap-3 mb-8">
              <div className="h-10 w-10 rounded-2xl bg-white flex items-center justify-center text-primary">
                <Icon name="auto_awesome" />
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest">AI Intelligence</p>
            </div>
            <p className="relative z-10 text-sm leading-relaxed font-medium text-slate-300">
              {recentSpend > 0
                ? `You've utilized ${utilization}% of your credit limit. Spending has increased by 4% compared to last cycle.`
                : 'Your financial footprint is minimal this month. Excellent saving posture.'}
            </p>
          </section>

          {nextBill && (
            <section className="rounded-[2.5rem] bg-amber-50 border border-amber-100 p-8 md:p-10">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 mb-6">Upcoming Liability</p>
              <div className="p-6 rounded-[2rem] bg-white shadow-sm border border-amber-100/50 mb-6">
                <p className="text-sm font-black text-slate-900">{nextBill.name}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Due {new Date(nextBill.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                <p className="text-2xl font-black text-amber-600 mt-4">{formatINR(nextBill.amount)}</p>
              </div>
              <Link to="/bills" className="block w-full py-4 rounded-2xl bg-amber-500 text-white text-center text-xs font-black uppercase tracking-widest shadow-amber-lg active:scale-95 transition-all">
                Settle Dues
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
