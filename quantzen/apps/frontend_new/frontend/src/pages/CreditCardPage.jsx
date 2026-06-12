import { useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatDate, formatINR } from '../lib/format';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

/* ── Premium Card Face ── */
function CardFront({ card, user, revealed, onReveal }) {
  const displayNumber = revealed
    ? card.fullCardNumber || card.cardNumber
    : card.cardNumber;

  return (
    <div className="absolute inset-0 overflow-hidden rounded-[2.5rem] [backface-visibility:hidden] brand-gradient shadow-2xl border border-white/20">
      {/* Glossy Overlay */}
      <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/10 pointer-events-none" />
      
      {/* Branding & Network */}
      <div className="relative z-10 flex items-start justify-between px-8 pt-10">
        <div className="flex flex-col">
          <span className="text-[10px] font-black tracking-[0.1em] text-white/90 uppercase leading-none">World Elite</span>
          <span className="mt-1 text-[8px] font-medium text-white/50 uppercase tracking-widest">Fakebank Premium</span>
        </div>
        <div className="flex items-center justify-center h-8 w-8 rounded-full bg-white/10 backdrop-blur-sm">
          <Icon name="contactless" className="text-xl text-white/80" />
        </div>
      </div>

      {/* EMV Chip */}
      <div className="relative z-10 mt-6 px-8">
        <div className="h-10 w-12 rounded-lg bg-gradient-to-br from-amber-200 via-amber-400 to-amber-200 shadow-inner relative overflow-hidden">
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-px opacity-30">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="border border-amber-900/20" />
            ))}
          </div>
        </div>
      </div>

      {/* Card Number */}
      <div className="relative z-10 mt-auto px-8 pb-10">
        <div className="flex justify-between items-center">
          <p className="font-mono text-2xl font-black tracking-[0.15em] text-white drop-shadow-lg">
            {displayNumber}
          </p>
        </div>
        
        <button
          onClick={onReveal}
          className="mt-3 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/30 hover:text-white transition"
        >
          <Icon name={revealed ? 'visibility_off' : 'visibility'} className="text-[14px]" />
          {revealed ? 'Secure details' : 'Reveal card details'}
        </button>
      </div>
    </div>
  );
}

function CardBack({ card, revealed }) {
  return (
    <div className="absolute inset-0 rounded-[2.5rem] [backface-visibility:hidden] [transform:rotateY(180deg)] overflow-hidden bg-[#0f172a] border border-white/10 shadow-2xl">
      {/* Subtle texture */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.05),transparent)] pointer-events-none" />
      
      {/* Magnetic Stripe */}
      <div className="mt-10 h-14 w-full bg-slate-950 shadow-inner" />
      
      {/* Signature & CVV Area */}
      <div className="mx-8 mt-10 flex items-center gap-4">
        <div className="flex-1 h-12 rounded-xl bg-white/90 flex items-center px-4 overflow-hidden shadow-inner">
          <div className="flex gap-1.5 opacity-20">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="h-6 w-1 bg-slate-900 rotate-12" />
            ))}
          </div>
          <span className="ml-auto text-[10px] font-black italic text-slate-400 select-none uppercase tracking-widest">Authorized Signature</span>
        </div>
        <div className="flex flex-col items-center">
          <p className="text-[8px] text-white/40 uppercase tracking-[0.2em] font-black">CVV</p>
          <div className="mt-1 rounded-xl bg-white px-5 py-2 font-mono font-black text-slate-900 text-lg shadow-lg border border-slate-200">
            {revealed ? '711' : '•••'}
          </div>
        </div>
      </div>

      {/* Info Text */}
      <div className="mt-10 px-8 space-y-4">
        <p className="text-[9px] font-medium text-white/20 leading-relaxed max-w-[90%]">
          This virtual card is the property of FAKEBANK. By using this card, you agree to the terms and conditions. If found, please return to any FAKEBANK branch or call our 24/7 support.
        </p>
        <div className="flex items-center justify-between opacity-20">
          <span className="text-[10px] font-black italic tracking-tighter text-white">VISA</span>
          <span className="text-[8px] font-bold text-white uppercase tracking-widest">Digital Hub Premium</span>
        </div>
      </div>
    </div>
  );
}

export default function CreditCardPage() {
  const { toast } = useToast();
  const { user, balance, transactions, creditCard, payCreditCard, toggleCardFreeze, setCardLimit } = useBankStore();

  const [showBack, setShowBack] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [limitInput, setLimitInput] = useState(String(creditCard.dailyLimit));
  const [loading, setLoading] = useState(false);

  const cardTransactions = useMemo(
    () => transactions.filter((t) => t.type === 'CC_PAYMENT').slice(0, 10),
    [transactions]
  );

  const utilization = Math.min(100, Math.round((creditCard.outstanding / creditCard.limit) * 100));

  const payNow = async () => {
    const amount = parseFloat(payAmount);
    if (!amount || isNaN(amount) || amount <= 0) {
      toast({ title: 'Invalid amount', description: 'Enter a valid payment amount.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    const res = await payCreditCard(amount);
    setLoading(false);
    if (!res.ok) { toast({ title: 'Payment failed', description: res.message, variant: 'destructive' }); return; }
    setPayAmount('');
    toast({ title: 'Payment successful', description: `${formatINR(amount)} paid to your card.` });
  };

  const updateLimit = () => {
    const amount = parseFloat(limitInput);
    if (!amount || isNaN(amount) || amount < 1000 || amount > creditCard.limit) {
      toast({ title: 'Invalid limit', description: `Must be ₹1,000 – ${formatINR(creditCard.limit)}`, variant: 'destructive' });
      return;
    }
    setCardLimit(amount);
    toast({ title: 'Limit updated', description: `New daily limit: ${formatINR(amount)}` });
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-12 animate-fade-up">
        
        {/* Main Column (8 cols) */}
        <div className="xl:col-span-8 space-y-8 animate-fade-up">
          
          {/* Main Card View */}
          <section className="rounded-[3rem] bg-white p-8 md:p-12 shadow-sm border border-slate-100 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-12">
              <div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">FAKEBANK Platinum</h2>
                <div className="mt-2 flex items-center gap-3">
                  <span className={`h-2.5 w-2.5 rounded-full ${creditCard.frozen ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]'} animate-pulse`} />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    {creditCard.frozen ? 'Frozen' : 'Active & Ready'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setShowBack((p) => !p); setRevealed(false); }}
                  className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-3 text-xs font-black text-slate-600 hover:border-primary/40 hover:text-primary transition-all shadow-sm active:scale-95"
                >
                  <Icon name="autorenew" className={`text-lg transition-transform duration-700 ${showBack ? 'rotate-180' : ''}`} />
                  Flip Card
                </button>
                <button
                  onClick={toggleCardFreeze}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all shadow-sm active:scale-90 ${creditCard.frozen ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}
                >
                  <Icon name={creditCard.frozen ? 'lock_open' : 'lock'} />
                </button>
              </div>
            </div>

            {/* Card Preview Area */}
            <div className="mx-auto max-w-[440px] [perspective:2000px] mb-12">
              <div className={`relative aspect-[1.586/1] w-full rounded-[2.5rem] transition-all duration-1000 [transform-style:preserve-3d] shadow-2xl shadow-orange-500/10 ${showBack ? '[transform:rotateY(180deg)]' : 'hover:scale-[1.02]'}`}>
                <CardFront card={creditCard} user={user} revealed={revealed} onReveal={() => setRevealed(!revealed)} />
                <CardBack card={creditCard} revealed={revealed} />
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatBox label="Outstanding" value={formatINR(creditCard.outstanding)} sub="Due in 12 days" />
              <StatBox label="Available" value={formatINR(creditCard.limit - creditCard.outstanding)} sub="of total limit" />
              <StatBox label="Min Due" value={formatINR(creditCard.minDue)} sub="Upcoming" />
              <StatBox label="Utilized" value={`${utilization}%`} sub="of credit line" />
            </div>
          </section>

          {/* Transactions List */}
          <section className="rounded-[3rem] bg-white shadow-sm border border-slate-100 overflow-hidden">
            <div className="flex items-center justify-between p-8 md:p-10 pb-4">
              <div>
                <h3 className="text-sm font-black uppercase tracking-[0.25em] text-slate-500">Card Transactions</h3>
                <p className="mt-1 text-xs text-slate-400 font-medium">Your recent credit activities</p>
              </div>
              <button className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition border border-slate-100">
                <Icon name="filter_list" className="text-base" /> Filter
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-separate border-spacing-0">
                <thead>
                  <tr className="bg-slate-50/50 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    <th className="px-10 py-5">Recipient / Activity</th>
                    <th className="px-10 py-5">Reference</th>
                    <th className="px-10 py-5">Date</th>
                    <th className="px-10 py-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {cardTransactions.map((txn) => (
                    <tr key={txn.reference} className="group hover:bg-slate-50 transition-colors">
                      <td className="px-10 py-6">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 group-hover:text-primary transition-colors shadow-sm">
                            <Icon name="shopping_bag" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900">{txn.beneficiary || 'FAKEBANK Platinum Card'}</p>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Card Transaction</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-6 text-[11px] font-mono font-bold text-slate-400 uppercase">{txn.reference.slice(0, 12)}</td>
                      <td className="px-10 py-6 text-[11px] font-bold text-slate-500">{new Date(txn.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td className="px-10 py-6 text-right text-sm font-black text-slate-900">{formatINR(txn.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-10 pt-6 text-center border-t border-slate-50">
              <button className="text-[10px] font-black uppercase tracking-[0.25em] text-rose-500 hover:underline">Download Statement (PDF) →</button>
            </div>
          </section>
        </div>

        {/* Right Sidebar (4 cols) */}
        <div className="xl:col-span-4 space-y-8 animate-fade-up [animation-delay:200ms]">
          
          {/* Pay Card Bill */}
          <section className="rounded-[3rem] bg-slate-900 p-8 md:p-10 text-white shadow-2xl relative overflow-hidden">
            <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-primary mb-8">Pay Card Bill</h3>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-white/5 border border-white/5 p-5">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Outstanding</span>
                <span className="text-lg font-black">{formatINR(creditCard.outstanding)}</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-white/5 border border-white/5 p-5">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Minimum Due</span>
                <span className="text-lg font-black text-amber-400">{formatINR(creditCard.minDue)}</span>
              </div>
            </div>

            <div className="mt-10 space-y-4">
              <div className="space-y-2">
                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-1">Payment Amount</label>
                <div className="relative">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 font-black">₹</span>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-2xl bg-white/5 border border-white/10 px-10 py-5 text-xl font-black outline-none focus:border-primary/50 focus:bg-white/10 transition"
                  />
                </div>
              </div>
              <button
                onClick={payNow}
                disabled={loading}
                className="brand-gradient w-full rounded-2xl py-5 text-sm font-black text-white shadow-orange-lg hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
              >
                {loading ? 'Processing...' : 'Settle Now'}
              </button>
            </div>
          </section>

          {/* Security & Limits */}
          <section className="rounded-[3rem] bg-white p-8 md:p-10 shadow-sm border border-slate-100">
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-8">Security & Limits</h3>
            
            <div className="space-y-8">
              {/* Limit Slider */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Daily Transaction Limit</span>
                  <span className="text-sm font-black text-primary">{formatINR(parseFloat(limitInput))}</span>
                </div>
                <div className="px-1">
                  <input 
                    type="range" min="1000" max={creditCard.limit} step="1000"
                    value={limitInput} onChange={(e) => setLimitInput(e.target.value)}
                    className="w-full accent-primary h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
                <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  <span>₹1,000</span>
                  <span>{formatINR(creditCard.limit)}</span>
                </div>
                <button onClick={updateLimit} className="w-full py-3 rounded-xl border border-slate-100 bg-slate-50 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-900 hover:text-white transition-all">
                  Save Limit
                </button>
              </div>

              <div className="h-px bg-slate-50" />

              {/* Toggles */}
              <div className="space-y-5">
                <ToggleItem label="Online Payments" icon="public" active />
                <ToggleItem label="Contactless (NFC)" icon="contactless" active />
                <ToggleItem label="International" icon="language" active={false} />
                <ToggleItem label="Cash Withdrawal" icon="atm" active={false} />
              </div>
            </div>
          </section>

          {/* Balance Preview */}
          <section className="bg-[#f8fafc] rounded-[2.5rem] p-8 border border-slate-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="h-10 w-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Icon name="account_balance_wallet" className="text-xl" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Source Account</p>
                <p className="text-xs font-black text-slate-900">Savings Balance</p>
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 tracking-tighter">{formatINR(balance)}</p>
            <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Available to pay card bills</p>
          </section>
        </div>
      </div>
  );
}

function StatBox({ label, value, sub }) {
  return (
    <div className="rounded-3xl bg-slate-50/50 border border-slate-100 p-5 group hover:bg-white hover:shadow-xl hover:-translate-y-1 transition-all">
      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-black text-slate-900">{value}</p>
      <p className="mt-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest">{sub}</p>
    </div>
  );
}

function ToggleItem({ label, icon, active }) {
  return (
    <div className="flex items-center justify-between group cursor-pointer">
      <div className="flex items-center gap-4">
        <div className="h-9 w-9 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-primary/10 group-hover:text-primary transition-colors">
          <Icon name={icon} className="text-[18px]" />
        </div>
        <span className="text-[11px] font-black text-slate-700 uppercase tracking-widest">{label}</span>
      </div>
      <div className={`h-6 w-11 rounded-full p-1 transition-all duration-300 ${active ? 'bg-primary' : 'bg-slate-200'}`}>
        <div className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-300 ${active ? 'translate-x-5' : 'translate-x-0'}`} />
      </div>
    </div>
  );
}
