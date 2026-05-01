import AppLayout from '../layouts/AppLayout';
import { formatINR } from '../lib/format';

const LOANS = [
  { id: 'ln-1', type: 'Home Loan', amount: 2200000, emi: 31200, nextDue: '2026-04-15', status: 'Active' },
  { id: 'ln-2', type: 'Personal Loan', amount: 180000, emi: 9200, nextDue: '2026-04-20', status: 'Active' },
];

export default function LoansPage() {
  return (
    <AppLayout eyebrow="Loans" title="Loan Center">
      <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
        <p className="text-sm text-slate-500">Track EMIs, outstanding balances, and repayment schedule.</p>
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {LOANS.map((loan) => (
            <article key={loan.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{loan.type}</p>
              <h3 className="mt-1 font-headline text-2xl font-black text-slate-900">{formatINR(loan.amount)}</h3>
              <div className="mt-3 space-y-1 text-sm">
                <Info label="Monthly EMI" value={formatINR(loan.emi)} />
                <Info label="Next Due" value={new Date(loan.nextDue).toLocaleDateString('en-IN')} />
                <Info label="Status" value={loan.status} />
              </div>
            </article>
          ))}
        </div>
      </section>
    </AppLayout>
  );
}

function Info({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{value}</p>
    </div>
  );
}
