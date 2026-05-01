import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { formatDate, formatINR } from '../lib/format';

export default function AccountsPage() {
  const { user, balance, creditCard, transactions } = useBankStore();

  const lastTxn = transactions[0];

  return (
    <AppLayout eyebrow="Accounts" title="Accounts Overview">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card lg:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Primary Savings</p>
          <h3 className="mt-2 font-headline text-3xl font-black text-slate-950">{formatINR(balance)}</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Tile label="Account Holder" value={user?.fullName || 'N/A'} />
            <Tile label="Customer ID" value={user?.customerId || 'N/A'} />
            <Tile label="Account Number" value={user?.accountNumber || '****0000'} />
            <Tile label="Branch" value={user?.branch || 'Digital Branch'} />
          </div>
        </section>

        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Credit Account</p>
          <h3 className="mt-2 font-headline text-3xl font-black text-slate-950">{formatINR(creditCard.outstanding)}</h3>
          <div className="mt-4 space-y-2 text-sm">
            <Info label="Card Limit" value={formatINR(creditCard.limit)} />
            <Info label="Daily Limit" value={formatINR(creditCard.dailyLimit)} />
            <Info label="Min Due" value={formatINR(creditCard.minDue)} />
            <Info label="Status" value={creditCard.frozen ? 'Frozen' : 'Active'} />
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
        <h3 className="font-headline text-xl font-black text-slate-950">Latest Account Activity</h3>
        {lastTxn ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <Info label="Date" value={formatDate(lastTxn.createdAt)} />
            <Info label="Reference" value={lastTxn.reference} />
            <Info label="Type" value={lastTxn.type} />
            <Info label="Beneficiary" value={lastTxn.beneficiary || 'N/A'} />
            <Info label="Amount" value={formatINR(lastTxn.amount)} />
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No recent transaction found.</p>
        )}
      </section>
    </AppLayout>
  );
}

function Tile({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <p className="text-slate-500">{label}</p>
      <p className="text-right font-semibold text-slate-900">{value}</p>
    </div>
  );
}
