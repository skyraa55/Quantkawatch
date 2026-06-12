import { useState } from 'react';
import { useAppStore } from '../store';

const BENEFICIARIES = [
  { name: 'Priya Sharma', account: '****7823', ifsc: 'HDFC0001234', bank: 'HDFC Bank' },
  { name: 'Rahul Gupta', account: '****4512', ifsc: 'SBIN0001122', bank: 'SBI' },
  { name: 'InfoTech Ltd.', account: '****9001', ifsc: 'ICIC0003344', bank: 'ICICI Bank' },
];

type Step = 'select' | 'amount' | 'review' | 'success';

export default function VaultAssetsPage() {
  const { balance, deductBalance, addTransaction } = useAppStore();
  const [step, setStep] = useState<Step>('select');
  const [selectedBen, setSelectedBen] = useState<typeof BENEFICIARIES[0] | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'IMPS' | 'NEFT' | 'UPI'>('IMPS');
  const [refNo] = useState(`QK${Date.now().toString().slice(-8)}`);
  const [amtError, setAmtError] = useState('');

  const handleAmountNext = () => {
    const val = parseFloat(amount);
    if (!val || val <= 0) { setAmtError('Please enter a valid amount.'); return; }
    if (val > balance) { setAmtError('Insufficient balance.'); return; }
    setAmtError('');
    setStep('review');
  };

  const handleConfirm = () => {
    const val = parseFloat(amount);
    deductBalance(val);
    addTransaction({
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }) + ' IST',
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      service: 'Ledger-Alpha-01',
      serviceColor: 'bg-blue-400',
      amount: val,
      status: 'Success',
      description: `${method} Transfer to ${selectedBen?.name}`,
      channel: 'Web Dashboard',
    });
    setStep('success');
  };

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Vault Assets</h2>
        <p className="text-gray-500 text-sm">Manage your balances and initiate secure transfers.</p>
      </div>

      {/* Account Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
        <div className="bg-gradient-to-br from-primary to-primary-container text-on-primary rounded-2xl p-6 shadow-lg">
          <div className="flex justify-between items-start mb-6">
            <div>
              <p className="text-[10px] uppercase tracking-widest opacity-70 font-bold">Primary Account</p>
              <p className="text-sm opacity-80">●●●● ●●●● 7823</p>
            </div>
            <span className="material-symbols-outlined opacity-60" style={{ fontSize: 28 }}>account_balance</span>
          </div>
          <p className="text-[10px] uppercase tracking-widest opacity-60 mb-1">Available Balance</p>
          <p className="text-4xl font-black font-manrope">₹{balance.toLocaleString('en-IN')}</p>
          <div className="flex items-center gap-2 mt-4">
            <span className="w-2 h-2 rounded-full bg-emerald-300" />
            <span className="text-xs opacity-70">Account Active</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">CC Outstanding</span>
            <span className="material-symbols-outlined text-red-500 opacity-50" style={{ fontSize: 22 }}>credit_card</span>
          </div>
          <p className="text-3xl font-extrabold font-manrope text-red-600 mb-1">₹{useAppStore.getState().ccOutstanding.toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-400">Due: 15th May 2026</p>
        </div>
        <div className="kpi-card">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Monthly Spend</span>
            <span className="material-symbols-outlined text-yellow-500 opacity-50" style={{ fontSize: 22 }}>trending_up</span>
          </div>
          <p className="text-3xl font-extrabold font-manrope text-on-surface mb-1">₹14,900</p>
          <div className="h-1 w-full bg-gray-100 rounded-full mt-3">
            <div className="h-full bg-yellow-500 rounded-full" style={{ width: '42%' }} />
          </div>
          <p className="text-xs text-gray-400 mt-1">42% of ₹35,000 limit</p>
        </div>
      </div>

      {/* Pay/Transfer Module */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="text-lg font-bold font-manrope text-on-surface">Pay / Transfer</h3>
          <p className="text-sm text-gray-400 mt-1">Secure IMPS · NEFT · UPI transfers</p>
        </div>

        {/* Stepper */}
        <div className="flex border-b border-gray-100 bg-gray-50 overflow-x-auto no-scrollbar scroll-smooth">
          <div className="flex min-w-[500px] w-full items-center">
          {(['select', 'amount', 'review', 'success'] as Step[]).map((s, i) => (
            <div key={s} className={`flex-1 flex items-center justify-center py-3 text-xs font-bold uppercase tracking-widest transition-colors ${step === s ? 'text-primary border-b-2 border-primary' : i < ['select','amount','review','success'].indexOf(step) ? 'text-emerald-600' : 'text-gray-400'}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center mr-2 text-[10px] font-black ${step === s ? 'bg-gradient-to-r from-primary to-primary-container text-white' : i < ['select','amount','review','success'].indexOf(step) ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>{i + 1}</span>
              {s === 'select' ? 'Beneficiary' : s.charAt(0).toUpperCase() + s.slice(1)}
            </div>
          ))}
        </div>
      </div>

        <div className="p-8">
          {step === 'select' && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-gray-600 mb-4">Select a beneficiary</p>
              {BENEFICIARIES.map((ben) => (
                <label
                  key={ben.account}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${selectedBen?.account === ben.account ? 'border-primary bg-gradient-to-r from-primary to-primary-container-fixed/20' : 'border-gray-100/20 hover:border-primary/40'}`}
                >
                  <input type="radio" className="hidden" name="ben" checked={selectedBen?.account === ben.account} onChange={() => setSelectedBen(ben)} />
                  <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary to-primary-container/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-primary font-bold text-sm">{ben.name[0]}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-on-surface">{ben.name}</p>
                    <p className="text-xs text-gray-400">{ben.bank} · {ben.account} · {ben.ifsc}</p>
                  </div>
                  {selectedBen?.account === ben.account && (
                    <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  )}
                </label>
              ))}
              <button
                className="btn-primary w-full mt-6 flex items-center justify-center gap-2"
                onClick={() => selectedBen && setStep('amount')}
                disabled={!selectedBen}
              >
                Continue <span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_forward</span>
              </button>
            </div>
          )}

          {step === 'amount' && (
            <div className="max-w-sm mx-auto space-y-6">
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2">Transfer Amount (₹)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-lg">₹</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input-field pl-8 text-2xl font-bold"
                    placeholder="0"
                  />
                </div>
                <p className="text-xs text-gray-400 mt-1">Available: ₹{balance.toLocaleString('en-IN')}</p>
                {amtError && <p className="text-sm text-error mt-1">{amtError}</p>}
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-widest font-bold text-on-surface-variant mb-2">Transfer Method</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['IMPS', 'NEFT', 'UPI'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      className={`py-3 rounded-2xl border-2 font-bold text-sm transition-all ${method === m ? 'border-primary bg-gradient-to-r from-primary to-primary-container text-white' : 'border-gray-100/20 text-gray-600 hover:border-primary/40'}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <button className="btn-secondary flex-1" onClick={() => setStep('select')}>Back</button>
                <button className="btn-primary flex-1" onClick={handleAmountNext}>Review</button>
              </div>
            </div>
          )}

          {step === 'review' && selectedBen && (
            <div className="max-w-sm mx-auto">
              <div className="bg-surface-container-low rounded-2xl p-6 space-y-4 mb-6">
                <h4 className="text-sm font-bold uppercase tracking-widest text-gray-400">Review Transfer</h4>
                {[
                  { label: 'To', value: selectedBen.name },
                  { label: 'Account', value: `${selectedBen.bank} · ${selectedBen.account}` },
                  { label: 'Amount', value: `₹${parseFloat(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
                  { label: 'Method', value: method },
                  { label: 'Reference', value: refNo },
                  { label: 'PQC Encryption', value: 'CRYSTALS-Kyber (NIST L3)' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between items-center py-2 border-b border-gray-200/50">
                    <span className="text-xs text-gray-400 font-medium">{label}</span>
                    <span className="text-sm font-bold text-on-surface">{value}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button className="btn-secondary flex-1" onClick={() => setStep('amount')}>Back</button>
                <button className="btn-primary flex-1" onClick={handleConfirm}>Confirm & Pay</button>
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="text-center py-8">
              <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-6">
                <span className="material-symbols-outlined text-emerald-600" style={{ fontSize: 40, fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
              <h3 className="text-2xl font-extrabold font-manrope text-on-surface mb-2">Transfer Successful!</h3>
              <p className="text-gray-500 mb-1">₹{parseFloat(amount).toLocaleString('en-IN')} sent to <strong>{selectedBen?.name}</strong></p>
              <p className="text-xs text-gray-400 mb-6 font-mono">Ref: {refNo}</p>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-6">
                <p className="text-xs text-emerald-700 font-bold">New Balance: ₹{balance.toLocaleString('en-IN')}</p>
              </div>
              <button className="btn-primary px-8" onClick={() => { setStep('select'); setAmount(''); setSelectedBen(null); }}>
                Make Another Transfer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
