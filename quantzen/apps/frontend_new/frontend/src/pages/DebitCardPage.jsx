import { useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatDate, formatINR } from '../lib/format';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function DebitCardPage() {
  const { toast } = useToast();
  const { user, balance, transactions, payDebitCard } = useBankStore();

  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('POS purchase');
  const [loading, setLoading] = useState(false);

  const debitTransactions = useMemo(
    () => transactions.filter((txn) => txn.type === 'DC_PAYMENT').slice(0, 8),
    [transactions]
  );

  const submitDebitPayment = async () => {
    const amount = parseFloat(amountInput);
    if (!amount || Number.isNaN(amount) || amount <= 0) {
      toast({ title: 'Invalid amount', description: 'Enter a valid debit amount.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const response = await payDebitCard(amount, noteInput);
    setLoading(false);

    if (!response.ok) {
      toast({ title: 'Debit payment failed', description: response.message, variant: 'destructive' });
      return;
    }

    setAmountInput('');
    toast({ title: 'Debit payment successful', description: `${formatINR(amount)} paid from your debit card.` });
  };

  const actions = (
    <div className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      <Icon name="account_balance_wallet" />
      <span className="font-semibold">Balance: {formatINR(balance)}</span>
    </div>
  );

  return (
    <AppLayout eyebrow="Cards" title="Debit Card Payments" actions={actions}>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.25em] text-slate-500">Debit Channel</p>
              <h3 className="mt-1 font-headline text-2xl font-black text-slate-950">RuPay Debit</h3>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Device-bound secure flow
            </div>
          </div>

          <div className="mt-5 rounded-[28px] bg-gradient-to-br from-emerald-700 via-teal-600 to-cyan-500 p-6 text-white">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-100">Debit Card</p>
              <Icon name="contactless" className="text-3xl text-emerald-100" />
            </div>
            <p className="mt-7 font-mono text-2xl tracking-[0.2em]">**** **** **** 8217</p>
            <div className="mt-7 flex items-end justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-100">Card Holder</p>
                <p className="font-semibold uppercase">{user?.fullName || 'CUSTOMER'}</p>
              </div>
              <p className="text-sm">Exp 11/29</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Amount</label>
              <input
                type="number"
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value)}
                placeholder="0.00"
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Note</label>
              <input
                value={noteInput}
                onChange={(event) => setNoteInput(event.target.value)}
                placeholder="POS purchase"
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
              />
            </div>
          </div>

          <button
            onClick={submitDebitPayment}
            disabled={loading}
            className="brand-gradient mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-blue disabled:opacity-70"
          >
            {loading ? 'Processing...' : 'Pay with Debit Card'}
          </button>
        </section>

        <section className="space-y-4 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-slate-500">Session Context</p>
            <h3 className="mt-1 font-headline text-xl font-black text-slate-950">Flow Snapshot</h3>
          </div>
          <InfoRow label="Channel" value="card_debit" />
          <InfoRow label="User" value={user?.customerId || 'N/A'} />
          <InfoRow label="Balance" value={formatINR(balance)} />
          <InfoRow label="Policy" value="card-debit-v1" />
        </section>
      </div>

      <section className="mt-5 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
        <h3 className="font-headline text-xl font-black text-slate-950">Recent Debit Transactions</h3>
        <div className="mt-3 space-y-3">
          {debitTransactions.length === 0 ? (
            <p className="text-sm text-slate-500">No debit transactions yet.</p>
          ) : (
            debitTransactions.map((txn) => (
              <div key={txn.reference} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{txn.beneficiary || 'Debit payment'}</p>
                  <p className="text-xs text-slate-500">{formatDate(txn.createdAt)} • {txn.reference}</p>
                </div>
                <p className="text-sm font-bold text-slate-900">{formatINR(txn.amount)}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </AppLayout>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm">
      <p className="text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{value}</p>
    </div>
  );
}
