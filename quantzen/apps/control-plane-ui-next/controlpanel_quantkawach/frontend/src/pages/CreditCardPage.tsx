import { useState } from 'react';
import { useAppStore } from '../store';

export default function CreditCardPage() {
  const { ccOutstanding, makePayment, balance } = useAppStore();
  const [payAmount, setPayAmount] = useState('');
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState('');
  const creditLimit = 50000;
  const availableCredit = creditLimit - ccOutstanding;
  const utilizationPct = Math.round((ccOutstanding / creditLimit) * 100);

  const handlePay = () => {
    const val = parseFloat(payAmount);
    if (!val || val <= 0) { setError('Enter a valid amount.'); return; }
    if (val > ccOutstanding) { setError(`Cannot pay more than outstanding (₹${ccOutstanding.toLocaleString('en-IN')}).`); return; }
    if (val > balance) { setError('Insufficient account balance.'); return; }
    setError('');
    makePayment(val);
    setPaid(true);
  };

  const TRANSACTIONS = [
    { desc: 'Swiggy Order', date: 'Apr 9', amount: 480, type: 'debit' },
    { desc: 'Amazon Purchase', date: 'Apr 7', amount: 2100, type: 'debit' },
    { desc: 'Fuel — HP Petrol', date: 'Apr 5', amount: 3200, type: 'debit' },
    { desc: 'CC Payment', date: 'Apr 1', amount: 5000, type: 'credit' },
    { desc: 'Netflix Subscription', date: 'Mar 30', amount: 649, type: 'debit' },
  ];

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Credit Card Portal</h2>
        <p className="text-slate-500 text-sm">Manage your QuantKawach Platinum Card.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Card + Summary */}
        <div className="lg:col-span-7 space-y-6">
          {/* Physical card visual */}
          <div className="relative h-52 rounded-3xl bg-gradient-to-br from-slate-900 via-primary to-primary-container overflow-hidden shadow-2xl p-8 text-white">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 translate-x-20 -translate-y-20" />
            <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full bg-white/5 -translate-x-16 translate-y-16" />
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs opacity-60 uppercase tracking-widest mb-1">QuantKawach</p>
                  <p className="font-bold text-lg font-manrope">Platinum Secure</p>
                </div>
                <span className="material-symbols-outlined opacity-70" style={{ fontSize: 32, fontVariationSettings: "'FILL' 1" }}>contactless</span>
              </div>
              <div>
                <p className="font-mono text-xl tracking-[0.25em] mb-3">●●●● ●●●● ●●●● 4291</p>
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[9px] opacity-50 uppercase">Card Holder</p>
                    <p className="font-bold text-sm">QUANTUM USER</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] opacity-50 uppercase">Expires</p>
                    <p className="font-bold text-sm">12/28</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] opacity-50 uppercase mb-0.5">VISA</p>
                    <div className="flex">
                      <div className="w-7 h-7 rounded-full bg-red-500/70" />
                      <div className="w-7 h-7 rounded-full bg-amber-500/70 -ml-3" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Credit Summary */}
          <div className="grid grid-cols-3 gap-4">
            <div className="kpi-card text-center">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Outstanding</p>
              <p className="text-2xl font-extrabold font-manrope text-red-600">₹{ccOutstanding.toLocaleString('en-IN')}</p>
            </div>
            <div className="kpi-card text-center">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Avail. Credit</p>
              <p className="text-2xl font-extrabold font-manrope text-emerald-600">₹{availableCredit.toLocaleString('en-IN')}</p>
            </div>
            <div className="kpi-card text-center">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Utilization</p>
              <p className="text-2xl font-extrabold font-manrope text-on-surface">{utilizationPct}%</p>
            </div>
          </div>

          {/* Utilization bar */}
          <div className="bg-white rounded-xl p-5 shadow-card border border-outline-variant/10">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Credit Utilization</span>
              <span className="text-xs font-mono text-slate-500">₹{ccOutstanding.toLocaleString('en-IN')} / ₹{creditLimit.toLocaleString('en-IN')}</span>
            </div>
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${utilizationPct > 75 ? 'bg-red-500' : utilizationPct > 40 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-2">
              {utilizationPct > 75 ? '⚠ High utilization may affect credit score.' : utilizationPct > 40 ? 'Moderate utilization.' : '✓ Good utilization level.'}
            </p>
          </div>

          {/* Recent card transactions */}
          <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h4 className="font-bold font-manrope text-on-surface">Recent Transactions</h4>
            </div>
            {TRANSACTIONS.map((t) => (
              <div key={t.desc} className="flex items-center px-6 py-4 border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center mr-4 ${t.type === 'credit' ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                  <span className={`material-symbols-outlined ${t.type === 'credit' ? 'text-emerald-600' : 'text-slate-400'}`} style={{ fontSize: 18 }}>
                    {t.type === 'credit' ? 'arrow_downward' : 'arrow_upward'}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-on-surface">{t.desc}</p>
                  <p className="text-xs text-slate-400">{t.date}</p>
                </div>
                <span className={`text-sm font-bold ${t.type === 'credit' ? 'text-emerald-600' : 'text-red-600'}`}>
                  {t.type === 'credit' ? '+' : '-'}₹{t.amount.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment & Actions */}
        <div className="lg:col-span-5 space-y-6">
          {!paid ? (
            <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 p-8">
              <h3 className="text-lg font-bold font-manrope text-on-surface mb-6">Pay Bill</h3>
              {[
                { label: 'Minimum Due', value: Math.round(ccOutstanding * 0.05), class: 'bg-amber-50 border-amber-200 text-amber-700' },
                { label: 'Total Outstanding', value: ccOutstanding, class: 'bg-red-50 border-red-200 text-red-700' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => setPayAmount(opt.value.toString())}
                  className={`w-full flex justify-between items-center p-4 rounded-xl border mb-3 text-sm font-bold transition-all hover:opacity-80 ${opt.class}`}
                >
                  <span>{opt.label}</span>
                  <span>₹{opt.value.toLocaleString('en-IN')}</span>
                </button>
              ))}
              <div className="mt-4">
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2">Custom Amount</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    className="input-field pl-8"
                    placeholder="Enter amount"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                {error && <p className="text-sm text-error mt-1">{error}</p>}
              </div>
              <button className="btn-primary w-full mt-6" onClick={handlePay}>
                Pay Now
              </button>
              <p className="text-[10px] text-slate-400 text-center mt-4">Secured by CRYSTALS-Kyber PQC · NIST Compliant</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-emerald-600" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
              <h3 className="text-xl font-extrabold font-manrope text-on-surface mb-2">Payment Successful!</h3>
              <p className="text-slate-500 text-sm mb-4">₹{parseFloat(payAmount).toLocaleString('en-IN')} paid toward your credit card.</p>
              <p className="text-sm font-bold text-red-600 mb-1">Remaining Outstanding: ₹{ccOutstanding.toLocaleString('en-IN')}</p>
              <button className="btn-primary mt-6 px-8" onClick={() => { setPaid(false); setPayAmount(''); }}>
                Make Another Payment
              </button>
            </div>
          )}

          {/* Card Controls */}
          <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 p-6">
            <h4 className="font-bold font-manrope text-on-surface mb-4">Card Controls</h4>
            {[
              { icon: 'lock', label: 'Lock Card Temporarily', desc: 'Instantly freeze your card' },
              { icon: 'swap_vert', label: 'Set Spending Limit', desc: 'Adjust monthly limits' },
              { icon: 'notifications', label: 'Transaction Alerts', desc: 'SMS & email alerts' },
            ].map((ctrl) => (
              <div key={ctrl.label} className="flex items-center gap-4 py-3 border-b border-slate-50 last:border-0 cursor-pointer hover:bg-slate-50 rounded-lg px-2 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: 18 }}>{ctrl.icon}</span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-on-surface">{ctrl.label}</p>
                  <p className="text-xs text-slate-400">{ctrl.desc}</p>
                </div>
                <span className="material-symbols-outlined text-slate-300" style={{ fontSize: 18 }}>chevron_right</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
