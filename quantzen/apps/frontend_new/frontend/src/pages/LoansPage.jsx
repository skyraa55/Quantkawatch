import { formatINR } from '../lib/format';

/* Loans are static demo data — no real loan store exists in this project.
 Data is kept realistic and clearly labeled as demonstration data. */
const LOANS = [
  {
    id: 'ln-1',
    type: 'Home Loan',
    bank: 'FAKEBANK Housing',
    amount: 2200000,
    emi: 31200,
    paid: 620000,
    nextDue: '2026-04-15',
    status: 'Active',
    tenure: '20 years',
    rate: '8.5%',
    icon: 'home'
  },
  {
    id: 'ln-2',
    type: 'Personal Loan',
    bank: 'FAKEBANK Personal Finance',
    amount: 180000,
    emi: 9200,
    paid: 36800,
    nextDue: '2026-04-20',
    status: 'Active',
    tenure: '2 years',
    rate: '12%',
    icon: 'shopping_bag'
  },
];

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function LoansPage() {
  const totalEmi = LOANS.reduce((s, l) => s + l.emi, 0);
  const totalPrincipal = LOANS.reduce((s, l) => s + l.amount, 0);

  return (
    <div className="animate-fade-up space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Facilities</p>
          <p className="text-3xl font-black text-slate-900 mt-2">{LOANS.length}</p>
        </div>
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Liability</p>
          <p className="text-3xl font-black text-slate-900 mt-2">{formatINR(totalPrincipal)}</p>
        </div>
        <div className="rounded-[2rem] bg-white p-8 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aggregate EMI</p>
          <p className="text-3xl font-black text-slate-900 mt-2">{formatINR(totalEmi)}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-slate-900 p-5 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 h-full w-32 bg-gradient-to-l from-primary/20 to-transparent" />
        <Icon name="info" className="text-primary text-2xl" />
        <p className="text-xs font-bold tracking-wide">Simulator Mode: Loan data is currently static for demonstration purposes.</p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {LOANS.map((loan) => {
          const repaidPct = Math.round((loan.paid / loan.amount) * 100);
          return (
            <div key={loan.id} className="rounded-[2.5rem] bg-white p-8 md:p-10 border border-slate-100 shadow-sm group hover:shadow-xl transition-all">
              <div className="flex items-start justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-primary group-hover:bg-primary/5 transition-all">
                    <Icon name={loan.icon} className="text-3xl" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{loan.bank}</p>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight mt-0.5">{loan.type}</h3>
                  </div>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest">
                  {loan.status}
                </span>
              </div>

              <div className="mb-8">
                <p className="text-3xl font-black text-slate-900 tracking-tight">{formatINR(loan.amount)}</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Total Principal Amount</p>
              </div>

              <div className="space-y-3 mb-10">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-slate-400">Repayment Progress</span>
                  <span className="text-slate-900">{repaidPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500 transition-all duration-1000" style={{ width: `${repaidPct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Monthly EMI', value: formatINR(loan.emi) },
                  { label: 'Interest Rate', value: loan.rate },
                  { label: 'Facility Tenure', value: loan.tenure },
                  { label: 'Next Installment', value: new Date(loan.nextDue).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) },
                ].map(({ label, value }) => (
                  <div key={label} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
                    <p className="text-sm font-bold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
