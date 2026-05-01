import { useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatDate, formatINR } from '../lib/format';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function CreditCardPage() {
  const { toast } = useToast();
  const {
    user,
    balance,
    transactions,
    creditCard,
    payCreditCard,
    toggleCardFreeze,
    setCardLimit,
  } = useBankStore();

  const [showBack, setShowBack] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [limitInput, setLimitInput] = useState(String(creditCard.dailyLimit));
  const [loading, setLoading] = useState(false);
  const [showTransactions, setShowTransactions] = useState(false);

  const cardTransactions = useMemo(
    () => transactions.filter((txn) => txn.type === 'CC_PAYMENT').slice(0, 8),
    [transactions]
  );

  const utilization = Math.min(100, Math.round((creditCard.outstanding / creditCard.limit) * 100));

  const payNow = async () => {
    const amount = parseFloat(payAmount);
    if (!amount || Number.isNaN(amount) || amount <= 0) {
      toast({ title: 'Invalid amount', description: 'Enter a valid payment amount.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    const response = await payCreditCard(amount);
    setLoading(false);
    if (!response.ok) {
      toast({ title: 'Payment failed', description: response.message, variant: 'destructive' });
      return;
    }
    setPayAmount('');
    toast({ title: 'Payment successful', description: `${formatINR(amount)} paid to your card.` });
  };

  const updateLimit = async () => {
    const amount = parseFloat(limitInput);
    if (!amount || Number.isNaN(amount) || amount < 1000 || amount > creditCard.limit) {
      toast({ title: 'Invalid limit', description: 'Daily limit must be between 1,000 and card limit.', variant: 'destructive' });
      return;
    }
    const response = await setCardLimit(amount);
    if (!response.ok) {
      toast({ title: 'Update failed', description: response.message || 'Unable to update daily limit.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Limit updated', description: `New daily limit: ${formatINR(amount)}` });
  };

  const toggleFreeze = async () => {
    const response = await toggleCardFreeze();
    if (!response.ok) {
      toast({ title: 'Update failed', description: response.message || 'Unable to update card status.', variant: 'destructive' });
      return null;
    }
    return response.data?.frozen;
  };

  const actions = (
    <button
      onClick={async () => {
        const nextFrozen = await toggleFreeze();
        if (typeof nextFrozen !== 'boolean') return;
        toast({
          title: nextFrozen ? 'Card frozen' : 'Card unfrozen',
          description: nextFrozen ? 'Card transactions are temporarily blocked.' : 'Card transactions resumed.',
        });
      }}
      className={`rounded-2xl px-4 py-2.5 text-sm font-semibold ${
        creditCard.frozen ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
      }`}
    >
      {creditCard.frozen ? 'Unfreeze Card' : 'Freeze Card'}
    </button>
  );

  return (
    <AppLayout eyebrow="Cards" title="Card Management" actions={actions}>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-500">Primary Card</p>
              <h3 className="font-headline text-2xl font-black text-slate-950">Fake Bank Platinum</h3>
            </div>
            <button onClick={() => setShowBack((prev) => !prev)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600">
              Flip Card
            </button>
          </div>

          <div className="mt-5 [perspective:1200px]">
            <div
              className={`relative h-60 w-full rounded-[28px] transition duration-500 [transform-style:preserve-3d] ${
                showBack ? '[transform:rotateY(180deg)]' : ''
              }`}
            >
              <CardFront user={user} />
              <CardBack />
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <button
              onClick={async () => {
                const nextFrozen = await toggleFreeze();
                if (typeof nextFrozen !== 'boolean') return;
                toast({ title: nextFrozen ? 'Card frozen' : 'Card unfrozen' });
              }}
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              {creditCard.frozen ? 'Unfreeze Card' : 'Block Card'}
            </button>
            <button
              onClick={updateLimit}
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              Set Limit
            </button>
            <button
              onClick={() => setShowTransactions((prev) => !prev)}
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700"
            >
              View Transactions
            </button>
          </div>

          <div className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
            <Row label="Outstanding" value={formatINR(creditCard.outstanding)} />
            <Row label="Minimum Due" value={formatINR(creditCard.minDue)} />
            <Row label="Savings Balance" value={formatINR(balance)} />
            <Row label="Utilization" value={`${utilization}%`} />
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span>Utilization meter</span>
                <span>{utilization}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200">
                <div className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" style={{ width: `${utilization}%` }} />
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-500">Payments</p>
            <h3 className="font-headline text-xl font-black text-slate-950">Pay Card Bill</h3>
          </div>

          <input
            type="number"
            value={payAmount}
            onChange={(event) => setPayAmount(event.target.value)}
            placeholder="Enter amount"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
          />
          <button
            onClick={payNow}
            disabled={loading}
            className="brand-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-blue disabled:opacity-70"
          >
            {loading ? 'Processing...' : 'Pay Now'}
          </button>

          <div className="pt-3">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Daily Limit</label>
            <input
              type="number"
              value={limitInput}
              onChange={(event) => setLimitInput(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
            />
            <button onClick={updateLimit} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">
              Update Limit
            </button>
          </div>

          <div className="rounded-2xl bg-slate-900 p-4 text-sm text-slate-100">
            <p className="font-semibold">Freeze Toggle</p>
            <label className="mt-2 flex cursor-pointer items-center justify-between">
              <span>{creditCard.frozen ? 'Card is frozen' : 'Card is active'}</span>
              <button
                onClick={toggleFreeze}
                className={`h-7 w-12 rounded-full p-1 ${creditCard.frozen ? 'bg-red-500' : 'bg-emerald-500'}`}
              >
                <span className={`block h-5 w-5 rounded-full bg-white transition ${creditCard.frozen ? 'translate-x-0' : 'translate-x-5'}`} />
              </button>
            </label>
          </div>
        </section>
      </div>

      {showTransactions && (
        <section className="mt-5 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <h3 className="font-headline text-xl font-black text-slate-950">Card Transactions</h3>
          <div className="mt-3 space-y-3">
            {cardTransactions.length === 0 ? (
              <p className="text-sm text-slate-500">No card transactions yet.</p>
            ) : (
              cardTransactions.map((txn) => (
                <div key={txn.reference} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{txn.beneficiary || 'Card Payment'}</p>
                    <p className="text-xs text-slate-500">{formatDate(txn.createdAt)} • {txn.reference}</p>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{formatINR(txn.amount)}</p>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </AppLayout>
  );
}

function CardFront({ user }) {
  return (
    <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-[#1E3A8A] via-[#2554c7] to-[#34a4ff] p-6 text-white [backface-visibility:hidden]">
      <div className="flex items-start justify-between">
        <p className="text-xs uppercase tracking-[0.25em] text-blue-100">World Elite</p>
        <Icon name="contactless" className="text-3xl text-blue-100" />
      </div>
      <p className="mt-8 font-mono text-2xl tracking-[0.2em]">**** **** **** 4291</p>
      <div className="mt-8 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-blue-100">Card Holder</p>
          <p className="font-semibold uppercase">{user?.fullName || 'AYUSH RAJ'}</p>
        </div>
        <p className="text-sm">Exp 08/28</p>
      </div>
    </div>
  );
}

function CardBack() {
  return (
    <div className="absolute inset-0 rounded-[28px] bg-slate-900 p-6 text-white [backface-visibility:hidden] [transform:rotateY(180deg)]">
      <div className="mt-3 h-10 rounded bg-slate-700" />
      <div className="mt-8 rounded bg-white px-3 py-2 text-right font-mono text-slate-900">CVV •••</div>
      <p className="mt-8 text-xs text-slate-300">Virtual card support enabled • Tap to pay active</p>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{value}</p>
    </div>
  );
}
