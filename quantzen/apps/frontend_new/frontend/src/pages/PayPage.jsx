import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatINR } from '../lib/format';
import { loginWithDemoMpinIdentifierAdapter, setProtectedDemoCustomerMpinAdapter } from '../api/adapters/frontendCompat';

const TABS = ['UPI', 'IMPS', 'NEFT', 'RTGS', 'Netbanking'];

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

const maskAccountNumber = (acc) => {
  if (!acc) return '';
  const str = acc.toString();
  if (str.length <= 4) return str;
  return '•'.repeat(str.length - 4) + str.slice(-4);
};

function initialStateFor(tab) {
  if (tab === 'UPI') return { upiId: '', payeeName: '', amount: '', note: '', beneficiaryId: '' };
  return { beneficiaryId: '', account: '', ifsc: '', beneficiary: '', amount: '', remarks: '' };
}

/* ─── MPIN Modal ─── */
function MpinModal({ onAuthorize, onCancel, pending }) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const refs = useRef([]);

  const setDigit = (arr, setArr, refArr, i, raw) => {
    if (!/^\d?$/.test(raw)) return;
    const next = [...arr]; next[i] = raw; setArr(next); setError('');
    if (raw && i < arr.length - 1) refArr.current[i + 1]?.focus();
  };
  const handleKey = (arr, refArr, i, e) => {
    if (e.key === 'Backspace' && !arr[i] && i > 0) refArr.current[i - 1]?.focus();
  };

  const handleSubmit = async () => {
    const val = digits.join('');
    if (!/^\d{4}$/.test(val)) {
      setError('Enter your 4-digit MPIN');
      return;
    }

    const result = await onAuthorize(val);
    if (!result?.ok) {
      setError(result?.message || 'Incorrect MPIN');
      setDigits(['', '', '', '']);
      refs.current[0]?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-[2.5rem] bg-white p-8 shadow-2xl">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mx-auto">
          <Icon name="pin" className="text-3xl text-primary" />
        </div>
        <h3 className="mt-4 text-center font-headline text-xl font-black text-slate-900">Authorize Payment</h3>
        <p className="mt-1 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">
          Enter your registered 4-digit MPIN
        </p>

        <div className="mt-8 flex justify-center gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(n) => { refs.current[i] = n; }}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => setDigit(digits, setDigits, refs, i, e.target.value)}
              onKeyDown={(e) => handleKey(digits, refs, i, e)}
              className={`h-12 w-10 rounded-xl border text-center text-xl font-black text-slate-900 outline-none transition-all focus:scale-110 ${
                error ? 'border-red-300 bg-red-50' : d ? 'border-primary bg-primary/5 ring-4 ring-primary/10' : 'border-slate-100 bg-slate-50 focus:border-primary focus:bg-white'
              }`}
            />
          ))}
        </div>

        {error && <p className="mt-4 text-center text-[10px] font-black uppercase tracking-widest text-red-600">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={pending}
          className="brand-gradient mt-8 w-full rounded-2xl py-4 text-xs font-black uppercase tracking-widest text-white shadow-orange-lg transition hover:opacity-90 active:scale-95"
        >
          {pending ? 'Authorizing...' : 'Authorize Payment'}
        </button>
        <button onClick={onCancel} className="mt-4 w-full text-center text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-900 transition">
          Cancel Transaction
        </button>
      </div>
    </div>
  );
}

function ProtectedMpinSetupModal({ onSave, onCancel, pending, error }) {
  const [mpin, setMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [localError, setLocalError] = useState('');

  const submit = async () => {
    if (!/^\d{4}$/.test(mpin)) {
      setLocalError('Protected MPIN must be exactly 4 digits');
      return;
    }
    if (mpin !== confirmMpin) {
      setLocalError('MPIN values do not match');
      return;
    }
    setLocalError('');
    await onSave(mpin);
  };

  return (
    <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-[2.5rem] bg-white p-8 shadow-2xl">
        <h3 className="text-center font-headline text-xl font-black text-slate-900">Generate Protected MPIN</h3>
        <p className="mt-2 text-center text-[11px] font-bold text-slate-500">
          QuantZen protection is active. Set a new protected MPIN to continue payments.
        </p>
        <div className="mt-6 space-y-4">
          <PInput label="New MPIN" type="password" value={mpin} onChange={(v) => setMpin(v.replace(/\D/g, '').slice(0, 4))} placeholder="••••" icon="dialpad" />
          <PInput label="Confirm MPIN" type="password" value={confirmMpin} onChange={(v) => setConfirmMpin(v.replace(/\D/g, '').slice(0, 4))} placeholder="••••" icon="verified_user" />
        </div>
        {(localError || error) && (
          <p className="mt-4 text-center text-[10px] font-black uppercase tracking-widest text-red-600">{localError || error}</p>
        )}
        <button onClick={submit} disabled={pending} className="brand-gradient mt-6 w-full rounded-2xl py-4 text-xs font-black uppercase tracking-widest text-white shadow-orange-lg transition hover:opacity-90">
          {pending ? 'Securing...' : 'Save Protected MPIN'}
        </button>
        <button onClick={onCancel} className="mt-4 w-full text-center text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-900 transition">
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─── Beneficiary Dropdown ─── */
function BeneficiaryDropdown({ beneficiaries, selectedId, onSelect, onAdd, tab }) {
  return (
    <div>
      <label className="mb-2 block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Select Beneficiary</label>
      <div className="flex gap-3">
        <div className="relative flex-1 group">
          <Icon name="person" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
          <select
            value={selectedId || ""}
            onChange={(e) => {
              const b = beneficiaries.find(item => item.id === e.target.value);
              if (b) onSelect(b);
            }}
            className="w-full rounded-2xl border-2 border-transparent bg-slate-50 pl-12 pr-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition-all focus:border-primary/20 focus:bg-white shadow-inner appearance-none cursor-pointer"
          >
            <option value="">Choose a beneficiary</option>
            {beneficiaries.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({tab === 'UPI' ? (b.upiId || b.accountNo) : b.accountNo})
              </option>
            ))}
          </select>
          <Icon name="expand_more" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="shrink-0 flex items-center justify-center w-14 rounded-2xl border border-slate-100 bg-white text-primary shadow-sm hover:bg-slate-50 transition-all active:scale-90"
          title="Add New"
        >
          <Icon name="person_add" className="text-2xl" />
        </button>
      </div>
    </div>
  );
}

/* ─── Add Beneficiary Modal ─── */
function AddBeneficiaryModal({ onSave, onClose }) {
  const [form, setForm] = useState({ name: '', bank: '', accountNo: '', ifsc: '', upiId: '' });
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xl rounded-[3rem] bg-white p-8 md:p-10 shadow-2xl">
        <h3 className="font-headline text-2xl font-black text-slate-900 tracking-tight">Add Beneficiary</h3>
        <p className="mt-1 text-[10px] font-black uppercase tracking-widest text-slate-400">Save for frequent transfers</p>
        
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <PInput label="Full Name" value={form.name} onChange={(v) => set('name', v)} placeholder="Rahul Sharma" icon="person" />
          <PInput label="Bank Name" value={form.bank} onChange={(v) => set('bank', v)} placeholder="State Bank of India" icon="account_balance" />
          <PInput label="Account Number" value={form.accountNo} onChange={(v) => set('accountNo', v)} placeholder="000123456789" icon="pin" />
          <PInput label="IFSC Code" value={form.ifsc} onChange={(v) => set('ifsc', v.toUpperCase())} placeholder="SBIN0001234" icon="vpn_key" />
          <div className="md:col-span-2">
            <PInput label="UPI ID (Optional)" value={form.upiId} onChange={(v) => set('upiId', v)} placeholder="rahul@upi" icon="alternate_email" />
          </div>
        </div>

        <div className="mt-10 flex gap-4">
          <button type="button" onClick={onClose} className="flex-1 rounded-2xl border border-slate-100 py-4 text-xs font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition">Cancel</button>
          <button type="button" onClick={() => onSave(form)} className="flex-[2] brand-gradient rounded-2xl py-4 text-xs font-black uppercase tracking-widest text-white shadow-orange-lg active:scale-95 transition">Save Beneficiary</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Field helpers ─── */
function PInput({ label, value, onChange, placeholder, error, type = 'text', mask = false, icon }) {
  const [isFocused, setIsFocused] = useState(false);
  const displayValue = (mask && !isFocused && value) ? maskAccountNumber(value) : value;

  return (
    <div className="space-y-2">
      <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1">{label}</label>
      <div className="relative group">
        {icon && <Icon name={icon} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors text-[20px]" />}
        <input
          type={type} 
          value={displayValue || ''} 
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className={`w-full rounded-2xl border-2 border-transparent bg-slate-50 py-3.5 pr-4 text-sm font-bold text-slate-900 outline-none transition-all focus:bg-white ${icon ? 'pl-12' : 'pl-4'} ${error ? 'border-red-300 ring-4 ring-red-100' : 'focus:border-primary/20 shadow-inner'}`}
        />
      </div>
      {error && <p className="ml-1 text-[10px] font-bold text-red-600">{error}</p>}
    </div>
  );
}

function LiveInfoLine({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
      <span className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">{label}</span>
      <span className="font-black text-white text-sm">{value}</span>
    </div>
  );
}

function ReceiptRow({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
      <span className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">{label}</span>
      <span className="font-black text-slate-900 text-sm">{value}</span>
    </div>
  );
}

function PaymentSuccess({ data, onReset }) {
  return (
    <section className="mx-auto max-w-xl rounded-[3rem] border border-emerald-100 bg-white p-8 md:p-12 shadow-ambient text-center animate-fade-up">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 shadow-inner">
        <Icon name="check_circle" className="text-5xl" />
      </div>
      <h2 className="mt-8 font-headline text-3xl font-black text-slate-900 tracking-tight">Transfer Sent</h2>
      <p className="mt-2 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 px-4 py-1.5 rounded-full inline-block">Transaction Successful</p>
      
      <div className="mt-10 space-y-3">
        <ReceiptRow label="Reference" value={data.reference} />
        <ReceiptRow label="Beneficiary" value={data.beneficiary} />
        <ReceiptRow label="Amount" value={formatINR(data.amount)} />
        <ReceiptRow label="Method" value={data.method} />
      </div>

      <button onClick={onReset} className="brand-gradient mt-10 w-full rounded-2xl px-6 py-4 text-xs font-black uppercase tracking-widest text-white shadow-orange-lg hover:opacity-90 active:scale-95 transition">
        Make Another Payment
      </button>
    </section>
  );
}

/* ─── Main Page ─── */
export default function PayPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { balance, user, activeCustomerId, beneficiaries, transfer, addBeneficiary } = useBankStore();

  const [activeTab, setActiveTab] = useState('UPI');
  const [form, setFormState] = useState(initialStateFor('UPI'));
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showAddBen, setShowAddBen] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [qrHint, setQrHint] = useState(false);

  // MPIN modal state (backend-verified)
  const [showMpinAuth, setShowMpinAuth] = useState(false);
  const [authorizingMpin, setAuthorizingMpin] = useState(false);
  const [showProtectedMpinSetup, setShowProtectedMpinSetup] = useState(false);
  const [protectedSetupPending, setProtectedSetupPending] = useState(false);
  const [protectedSetupError, setProtectedSetupError] = useState('');
  const pendingSubmit = useRef(null);

  const sessionId = useMemo(() => `SIM-${Date.now().toString().slice(-6)}`, []);
  const amountNumber = parseFloat(form.amount || 0);
  const risk = amountNumber > 50000 ? 'HIGH' : amountNumber > 12000 ? 'MEDIUM' : 'LOW';
  const progress = Math.min(95, Math.max(15, Math.round((amountNumber / Math.max(balance, 1)) * 100)));

  const updateForm = (k, v) => { setFormState((p) => ({ ...p, [k]: v })); setErrors((p) => ({ ...p, [k]: '' })); };
  const switchTab = (tab) => { setActiveTab(tab); setFormState(initialStateFor(tab)); setErrors({}); setSuccessData(null); };

  const validate = () => {
    const next = {};
    const amount = parseFloat(form.amount);
    if (!amount || isNaN(amount) || amount <= 0) next.amount = 'Enter valid amount';
    if (amount > balance) next.amount = 'Insufficient funds';
    
    if (activeTab === 'UPI') {
      if (!form.upiId) next.upiId = 'UPI ID required';
      if (!form.payeeName) next.payeeName = 'Name required';
    } else {
      if (!form.beneficiary) next.beneficiary = 'Name required';
      if (!form.account) next.account = 'Account required';
      if (!form.ifsc) next.ifsc = 'IFSC required';
    }
    return next;
  };

  const handlePayClick = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    pendingSubmit.current = true;
    setShowMpinAuth(true);
  };

  const afterMpin = async (enteredMpin) => {
    const customerId = activeCustomerId || user?.customerId;
    if (!customerId) {
      return { ok: false, message: 'Please login again before authorizing payment.' };
    }

    setAuthorizingMpin(true);
    const verify = await loginWithDemoMpinIdentifierAdapter(customerId, enteredMpin);
    setAuthorizingMpin(false);
    if (!verify.ok) {
      if (/protected mpin|reset required/i.test(String(verify.message || ''))) {
        // Seamless migration: reuse the same MPIN entered for payment
        // as the protected MPIN when policy is enabled.
        const upgrade = await setProtectedDemoCustomerMpinAdapter(customerId, enteredMpin);
        if (!upgrade.ok) {
          setShowMpinAuth(false);
          setShowProtectedMpinSetup(true);
          setProtectedSetupError(String(upgrade.message || verify.message || 'Protected MPIN setup required'));
          return { ok: false, message: 'Protected MPIN setup required' };
        }
        const retry = await loginWithDemoMpinIdentifierAdapter(customerId, enteredMpin);
        if (!retry.ok) {
          return { ok: false, message: retry.message || 'Invalid MPIN' };
        }
      } else {
      return { ok: false, message: verify.message || 'Invalid MPIN' };
      }
    }

    setShowMpinAuth(false);
    const amount = parseFloat(form.amount);
    let recipient = activeTab === 'UPI' ? form.payeeName : form.beneficiary;
    const remarks = activeTab === 'UPI' ? form.note : form.remarks;

    setLoading(true);
    const method = activeTab.toUpperCase();
    const res = await transfer(recipient, amount, method, remarks);
    setLoading(false);

    if (!res.ok) { toast({ title: 'Payment failed', description: res.message, variant: 'destructive' }); return; }
    toast({ title: 'Success', description: `${formatINR(amount)} sent to ${recipient}` });
    setSuccessData({ ...res.data, method: activeTab, risk, sessionId });
    setFormState(initialStateFor(activeTab));
    return { ok: true };
  };

  const handleProtectedMpinSave = async (mpin) => {
    const customerId = activeCustomerId || user?.customerId;
    if (!customerId) {
      setProtectedSetupError('Please login again to continue.');
      return;
    }
    setProtectedSetupPending(true);
    setProtectedSetupError('');
    const result = await setProtectedDemoCustomerMpinAdapter(customerId, mpin);
    setProtectedSetupPending(false);
    if (!result.ok) {
      setProtectedSetupError(result.message || 'Failed to save protected MPIN');
      if (/Enable QuantZen MPIN protection policy/i.test(String(result.message || ''))) {
        setProtectedSetupError('Protection policy is OFF. Ask admin to enable QuantZen MPIN protection in control panel.');
      }
      return;
    }
    toast({ title: 'Protected MPIN Updated', description: 'Use the new MPIN to authorize this payment.' });
    setShowProtectedMpinSetup(false);
    setShowMpinAuth(true);
  };

  const handleSaveBeneficiary = async (data) => {
    if (!data.name || !data.accountNo || !data.ifsc) {
      toast({ title: 'Missing details', description: 'Name, account and IFSC are required', variant: 'destructive' }); return;
    }
    const result = await addBeneficiary({
      name: data.name,
      bank: data.bank || 'Other Bank',
      accountNo: data.accountNo,
      ifsc: data.ifsc.toUpperCase(),
      upiId: data.upiId
    });
    if (!result?.ok || !result?.data) {
      toast({ title: 'Unable to save beneficiary', description: result?.message || 'Please try again', variant: 'destructive' });
      return;
    }
    selectBeneficiary(result.data);
    setShowAddBen(false);
    toast({ title: 'Saved', description: `${result.data.name} added to contacts.` });
  };

  const selectBeneficiary = (b) => {
    if (activeTab === 'UPI') {
      updateForm('beneficiaryId', b.id);
      updateForm('upiId', b.upiId || '');
      updateForm('payeeName', b.name);
    } else {
      updateForm('beneficiaryId', b.id);
      updateForm('account', b.accountNo);
      updateForm('ifsc', b.ifsc);
      updateForm('beneficiary', b.name);
    }
  };

  return (
    <div className="animate-fade-up">
      {successData ? (
        <PaymentSuccess data={successData} onReset={() => setSuccessData(null)} />
      ) : (
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
          
          {/* Payment Form (8 cols) */}
          <section className="bg-white rounded-[3rem] border border-slate-100 p-8 md:p-10 shadow-sm xl:col-span-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Payments Hub</h2>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Universal Money Transfer</p>
              </div>
              <div className="flex items-center gap-3 bg-slate-50 px-5 py-2.5 rounded-2xl border border-slate-100">
                <Icon name="account_balance_wallet" className="text-primary" />
                <span className="text-sm font-black text-slate-900">{formatINR(balance)}</span>
              </div>
            </div>

            {/* Tab Bar */}
            <div className="flex gap-2 p-1.5 bg-slate-50 rounded-2xl mb-8 overflow-x-auto no-scrollbar">
              {TABS.map((tab) => (
                <button 
                  key={tab} 
                  onClick={() => switchTab(tab)}
                  className={`shrink-0 rounded-xl px-6 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all ${tab === activeTab ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400 hover:text-slate-900'}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <form className="space-y-8" onSubmit={handlePayClick}>
              <BeneficiaryDropdown
                beneficiaries={beneficiaries}
                selectedId={form.beneficiaryId}
                onSelect={selectBeneficiary}
                onAdd={() => setShowAddBen(true)}
                tab={activeTab}
              />

              <div className="h-px bg-slate-50" />

              {activeTab === 'UPI' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <PInput label="UPI ID" value={form.upiId} onChange={(v) => updateForm('upiId', v)} placeholder="name@upi" error={errors.upiId} icon="alternate_email" />
                  <PInput label="Payee Name" value={form.payeeName} onChange={(v) => updateForm('payeeName', v)} placeholder="Receiver name" error={errors.payeeName} icon="person" />
                  <PInput label="Transfer Amount" type="number" value={form.amount} onChange={(v) => updateForm('amount', v)} placeholder="0.00" error={errors.amount} icon="payments" />
                  <PInput label="Note (Optional)" value={form.note} onChange={(v) => updateForm('note', v)} placeholder="What's this for?" icon="edit_note" />
                  <div className="md:col-span-2">
                    <button type="button" onClick={() => { setQrHint(true); setTimeout(() => setQrHint(false), 3000); }}
                      className="flex items-center gap-3 rounded-2xl border-2 border-slate-100 bg-white px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-primary/20 hover:text-primary transition-all active:scale-95">
                      <Icon name="qr_code_scanner" className="text-xl" /> Scan Payment QR
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <PInput label="Beneficiary Name" value={form.beneficiary} onChange={(v) => updateForm('beneficiary', v)} placeholder="Full name" error={errors.beneficiary} icon="person" />
                  <PInput label="Bank IFSC" value={form.ifsc} onChange={(v) => updateForm('ifsc', v.toUpperCase())} placeholder="BANK0001234" error={errors.ifsc} icon="vpn_key" />
                  <PInput label="Account Number" value={form.account} onChange={(v) => updateForm('account', v)} placeholder="Recipient account" error={errors.account} mask={true} icon="pin" />
                  <PInput label="Transfer Amount" type="number" value={form.amount} onChange={(v) => updateForm('amount', v)} placeholder="0.00" error={errors.amount} icon="payments" />
                  <div className="md:col-span-2">
                    <PInput label="Remarks" value={form.remarks} onChange={(v) => updateForm('remarks', v)} placeholder="Optional transaction note" icon="edit_note" />
                  </div>
                </div>
              )}

              {qrHint && (
                <div className="rounded-[1.5rem] border border-emerald-100 bg-emerald-50 px-6 py-4 text-[11px] font-black uppercase tracking-widest text-emerald-800 animate-fade-up">
                  <Icon name="auto_awesome" className="text-lg mr-2 align-middle" /> 
                  Scanning system initialized.
                </div>
              )}

              <div className="flex items-center gap-3 rounded-2xl px-6 py-4 text-[10px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-700">
                <Icon name="verified_user" className="text-lg" />
                MPIN authorization is verified by backend
              </div>

              <button type="submit" disabled={loading}
                className="brand-gradient flex w-full items-center justify-center gap-3 rounded-[1.5rem] py-5 text-xs font-black uppercase tracking-[0.2em] text-white shadow-orange-lg hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50">
                {loading ? 'Processing Transaction...' : `Execute ${activeTab} Transfer`}
              </button>
            </form>
          </section>

          {/* Session Insight (4 cols) */}
          <section className="bg-slate-900 rounded-[3rem] p-8 md:p-10 text-white shadow-2xl xl:col-span-4 relative overflow-hidden flex flex-col h-fit sticky top-28">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Live Insight</p>
              <h3 className="mt-2 font-headline text-2xl font-black">Transaction Matrix</h3>
              
              <div className="mt-10 space-y-4">
                <LiveInfoLine label="Total Flow" value={formatINR(amountNumber || 0)} />
                <LiveInfoLine label="Risk Status" value={risk} />
                <LiveInfoLine label="Channel" value={activeTab} />
                <LiveInfoLine label="Identifier" value={sessionId} />
              </div>

              <div className="mt-12">
                <div className="flex justify-between items-end mb-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Security Progress</p>
                  <p className="text-xl font-black text-white">{progress}%</p>
                </div>
                <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full brand-gradient rounded-full transition-all duration-700" style={{ width: `${progress}%` }} />
                </div>
              </div>
              
              <div className="mt-10 p-6 rounded-[2rem] bg-white/5 border border-white/5">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <Icon name="shield_with_heart" />
                  </div>
                  <p className="text-[10px] font-bold text-slate-300 leading-relaxed uppercase tracking-wider">
                    End-to-end encrypted with 256-bit banking protocols.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {showAddBen && <AddBeneficiaryModal onSave={handleSaveBeneficiary} onClose={() => setShowAddBen(false)} />}
      {showMpinAuth && (
        <MpinModal
          onAuthorize={afterMpin}
          pending={authorizingMpin}
          onCancel={() => { setShowMpinAuth(false); pendingSubmit.current = null; }}
        />
      )}
      {showProtectedMpinSetup && (
        <ProtectedMpinSetupModal
          pending={protectedSetupPending}
          error={protectedSetupError}
          onSave={handleProtectedMpinSave}
          onCancel={() => {
            setShowProtectedMpinSetup(false);
            setProtectedSetupError('');
            navigate('/login');
          }}
        />
      )}
    </div>
  );
}
