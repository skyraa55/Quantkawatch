import { useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatINR } from '../lib/format';

const TABS = ['UPI', 'Netbanking', 'IMPS', 'NEFT', 'RTGS'];

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

function initialStateFor(tab) {
  if (tab === 'UPI') return { upiId: '', payeeName: '', amount: '', note: '', savedContactId: '' };
  if (tab === 'Netbanking') return { beneficiaryId: '', account: '', ifsc: '', amount: '', remarks: '' };
  return { account: '', ifsc: '', beneficiary: '', amount: '', remarks: '' };
}

function tabFromMode(mode) {
  const normalized = String(mode || '').trim().toUpperCase();
  if (normalized === 'UPI') return 'UPI';
  if (normalized === 'NETBANKING') return 'Netbanking';
  if (normalized === 'IMPS') return 'IMPS';
  if (normalized === 'NEFT') return 'NEFT';
  if (normalized === 'RTGS') return 'RTGS';
  return null;
}

export default function PayPage({ initialMode }) {
  const { toast } = useToast();
  const { balance, user, beneficiaries, transfer, syncUpiStatus, addBeneficiary } = useBankStore();
  const initialTab = tabFromMode(initialMode) || 'UPI';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [form, setForm] = useState(initialStateFor(initialTab));
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [newBeneficiary, setNewBeneficiary] = useState({ name: '', bank: '', accountNo: '', ifsc: '', upiId: '' });
  const [successData, setSuccessData] = useState(null);
  const [qrHint, setQrHint] = useState(false);
  const [upiFlow, setUpiFlow] = useState(null);

  const sessionId = useMemo(() => {
    const customerId = String(user?.customerId || '000000');
    return `SIM-${customerId.slice(-6)}`;
  }, [user?.customerId]);

  const amountNumber = parseFloat(form.amount || 0);
  const risk = amountNumber > 50000 ? 'HIGH' : amountNumber > 12000 ? 'MEDIUM' : 'LOW';
  const progress = Math.min(95, Math.max(15, Math.round((amountNumber / Math.max(balance, 1)) * 100)));

  const updateForm = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    setForm(initialStateFor(tab));
    setErrors({});
    setSuccessData(null);
    setUpiFlow(null);
  };

  const startUpiPolling = async ({ reference, transactionId, amount, method, riskLevel, providerName, paymentUrl }) => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const result = await syncUpiStatus(reference, transactionId);
      if (!result.ok) {
        continue;
      }

      const status = String(result.data?.status || '').toUpperCase();
      const nextProvider = result.data?.providerName || providerName;
      const nextUrl = result.data?.paymentUrl || paymentUrl;
      setUpiFlow((prev) => (prev ? { ...prev, status, providerName: nextProvider, paymentUrl: nextUrl } : prev));

      if (status === 'SUCCESS') {
        setSuccessData({
          reference,
          transactionId,
          amount,
          method,
          risk: riskLevel,
          sessionId,
          paymentUrl: nextUrl,
          providerName: nextProvider,
        });
        setUpiFlow(null);
        toast({ title: 'UPI payment successful', description: `${formatINR(amount)} completed via ${nextProvider || 'Razorpay'}.` });
        return;
      }
      if (status === 'FAILED') {
        toast({ title: 'UPI payment failed', description: 'Provider reported a failure. Please retry.', variant: 'destructive' });
        return;
      }
    }
  };

  const validate = () => {
    const next = {};
    const amount = parseFloat(form.amount);
    if (!amount || Number.isNaN(amount) || amount <= 0) next.amount = 'Enter a valid amount';
    if (amount > balance) next.amount = 'Insufficient balance';

    if (activeTab === 'UPI') {
      if (!form.upiId && !form.savedContactId) next.upiId = 'UPI ID or contact required';
      if (!form.payeeName && !form.savedContactId) next.payeeName = 'Payee name required';
    } else if (activeTab === 'Netbanking') {
      if (!form.account && !form.beneficiaryId) next.account = 'Beneficiary account required';
      if (!form.ifsc && !form.beneficiaryId) next.ifsc = 'IFSC required';
    } else {
      if (!form.account) next.account = 'Account required';
      if (!form.ifsc) next.ifsc = 'IFSC required';
      if (!form.beneficiary) next.beneficiary = 'Beneficiary name required';
    }
    return next;
  };

  const submitPayment = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const amount = parseFloat(form.amount);
    let recipient = form.payeeName || form.beneficiary || form.account;
    let remarks = form.note || form.remarks || '';

    if (activeTab === 'UPI' && form.savedContactId) {
      const saved = beneficiaries.find((item) => item.id === form.savedContactId);
      if (saved) recipient = saved.name;
    }
    if (activeTab === 'Netbanking' && form.beneficiaryId) {
      const ben = beneficiaries.find((item) => item.id === form.beneficiaryId);
      if (ben) recipient = ben.id;
    }

    setLoading(true);
    const method = activeTab === 'Netbanking' ? 'NETBANKING' : activeTab.toUpperCase();
    const response = await transfer(
      recipient,
      amount,
      method,
      remarks,
      activeTab === 'UPI'
        ? {
            upiId: form.upiId,
            payeeName: form.payeeName,
          }
        : {}
    );
    setLoading(false);

    if (!response.ok) {
      toast({ title: 'Payment failed', description: response.message, variant: 'destructive' });
      return;
    }

    if (activeTab === 'UPI') {
      const upiStatus = String(response.data?.upiStatus || '').toUpperCase();
      const transactionId = response.data?.transactionId || response.data?.reference;
      const paymentUrl = response.data?.paymentUrl;
      const providerName = response.data?.providerName;
      const reference = response.data?.reference || transactionId;

      if (upiStatus === 'PENDING' && reference && transactionId) {
        setUpiFlow({
          reference,
          transactionId,
          status: 'PENDING',
          providerName: providerName || 'Razorpay',
          paymentUrl: paymentUrl || '',
        });
        setForm(initialStateFor(activeTab));
        toast({
          title: 'UPI collect created',
          description: paymentUrl ? 'Open the provider link to authorize payment.' : 'Awaiting provider authorization.',
        });
        void startUpiPolling({ reference, transactionId, amount, method: activeTab, riskLevel: risk, providerName, paymentUrl });
        return;
      }

      if (upiStatus === 'FAILED') {
        setUpiFlow({
          reference: reference || '',
          transactionId: transactionId || '',
          status: 'FAILED',
          providerName: providerName || 'Razorpay',
          paymentUrl: paymentUrl || '',
        });
        toast({ title: 'UPI payment failed', description: 'Provider rejected the payment.', variant: 'destructive' });
        return;
      }

      toast({ title: 'UPI payment successful', description: `${formatINR(amount)} sent via ${providerName || 'Razorpay'}.` });
      setSuccessData({ ...response.data, method: activeTab, risk, sessionId });
      setUpiFlow(null);
      setForm(initialStateFor(activeTab));
      return;
    }

    toast({ title: 'Payment successful', description: `${formatINR(amount)} sent via ${activeTab}` });
    setSuccessData({ ...response.data, method: activeTab, risk, sessionId });
    setForm(initialStateFor(activeTab));
  };

  const createBeneficiary = async () => {
    if (!newBeneficiary.name || !newBeneficiary.accountNo || !newBeneficiary.ifsc) {
      toast({ title: 'Missing details', description: 'Please fill name, account and IFSC', variant: 'destructive' });
      return;
    }
    const response = await addBeneficiary({
      name: newBeneficiary.name,
      bank: newBeneficiary.bank || 'Other Bank',
      accountNo: newBeneficiary.accountNo,
      ifsc: newBeneficiary.ifsc.toUpperCase(),
      upiId: newBeneficiary.upiId,
    });
    if (!response.ok || !response.data) {
      toast({ title: 'Add beneficiary failed', description: response.message || 'Please try again.', variant: 'destructive' });
      return;
    }
    const entry = response.data;
    setForm((prev) => ({ ...prev, beneficiaryId: entry.id, account: entry.accountNo, ifsc: entry.ifsc }));
    setShowBeneficiaryModal(false);
    setNewBeneficiary({ name: '', bank: '', accountNo: '', ifsc: '', upiId: '' });
    toast({ title: 'Beneficiary added', description: `${entry.name} is ready for payment.` });
  };

  const actions = (
    <div className="flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-900">
      <Icon name="account_balance_wallet" />
      <span className="font-semibold">Balance: {formatINR(balance)}</span>
    </div>
  );

  return (
    <AppLayout eyebrow="Payments" title="Payments Hub" actions={actions}>
      {successData ? (
        <PaymentSuccess data={successData} onReset={() => setSuccessData(null)} />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <section className="space-y-5 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card xl:col-span-2">
            <div className="flex flex-wrap gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => switchTab(tab)}
                  className={`rounded-2xl px-4 py-2 text-sm font-semibold ${
                    tab === activeTab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <form className="space-y-4" onSubmit={submitPayment}>
              {activeTab === 'UPI' && (
                <UpiFields
                  form={form}
                  setForm={updateForm}
                  errors={errors}
                  beneficiaries={beneficiaries}
                  onScanQr={() => {
                    setQrHint(true);
                    setTimeout(() => setQrHint(false), 2200);
                  }}
                />
              )}

              {activeTab === 'Netbanking' && (
                <NetbankingFields
                  form={form}
                  setForm={updateForm}
                  errors={errors}
                  beneficiaries={beneficiaries}
                  onAddBeneficiary={() => setShowBeneficiaryModal(true)}
                />
              )}

              {['IMPS', 'NEFT', 'RTGS'].includes(activeTab) && (
                <GenericBankFields form={form} setForm={updateForm} errors={errors} method={activeTab} />
              )}

              <button
                type="submit"
                disabled={loading}
                className="brand-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-semibold text-white shadow-blue hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Processing
                  </>
                ) : (
                  <>
                    Pay via {activeTab}
                    <Icon name="arrow_forward" />
                  </>
                )}
              </button>
            </form>

            {qrHint && (
              <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                QR scanner simulated. Merchant UPI details auto-detected in real integration.
              </p>
            )}

            {upiFlow && activeTab === 'UPI' && (
              <div className="space-y-3 rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
                <p className="font-semibold">UPI provider flow: {upiFlow.status}</p>
                <p>Provider: {upiFlow.providerName || 'Razorpay'}</p>
                <p>Transaction: {upiFlow.transactionId || '-'}</p>
                {upiFlow.paymentUrl ? (
                  <a
                    href={upiFlow.paymentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex rounded-xl bg-cyan-600 px-3 py-2 font-semibold text-white"
                  >
                    Open UPI Payment Link
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={async () => {
                    const result = await syncUpiStatus(upiFlow.reference, upiFlow.transactionId);
                    if (!result.ok) {
                      toast({ title: 'Status check failed', description: result.message || 'Unable to fetch UPI status.' });
                      return;
                    }
                    const status = String(result.data?.status || '').toUpperCase();
                    setUpiFlow((prev) =>
                      prev
                        ? {
                            ...prev,
                            status,
                            providerName: result.data?.providerName || prev.providerName,
                            paymentUrl: result.data?.paymentUrl || prev.paymentUrl,
                          }
                        : prev
                    );
                  }}
                  className="rounded-xl border border-cyan-300 bg-white px-3 py-2 font-semibold text-cyan-800"
                >
                  Refresh UPI Status
                </button>
              </div>
            )}

            <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <ContextTile label="Session Context" value={`Customer ${user?.customerId} on secure simulator`} icon="security" />
              <ContextTile label="Device Context" value="Chrome / Linux / Bengaluru" icon="devices" />
            </div>
          </section>

          <section className="rounded-[30px] border border-slate-200/70 bg-slate-950 p-5 text-white shadow-card-lg">
            <p className="text-[11px] uppercase tracking-[0.25em] text-blue-200/70">Live Transaction</p>
            <h3 className="mt-2 font-headline text-2xl font-black">Session Insight</h3>

            <div className="mt-5 space-y-3 text-sm">
              <LiveInfoLine label="Amount" value={formatINR(amountNumber || 0)} />
              <LiveInfoLine label="Risk" value={risk} />
              <LiveInfoLine label="Session ID" value={sessionId} />
              <LiveInfoLine label="Method" value={activeTab} />
            </div>

            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                <span>Verification Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/20">
                <div className="animate-meter h-2 rounded-full bg-gradient-to-r from-cyan-300 to-blue-400" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </section>
        </div>
      )}

      {showBeneficiaryModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowBeneficiaryModal(false);
          }}
        >
          <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-card-lg">
            <h3 className="font-headline text-2xl font-black text-slate-900">Add New Beneficiary</h3>
            <p className="mt-1 text-sm text-slate-500">Save once and use instantly in netbanking.</p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Name" value={newBeneficiary.name} onChange={(value) => setNewBeneficiary((prev) => ({ ...prev, name: value }))} />
              <Input label="Bank" value={newBeneficiary.bank} onChange={(value) => setNewBeneficiary((prev) => ({ ...prev, bank: value }))} />
              <Input label="Account Number" value={newBeneficiary.accountNo} onChange={(value) => setNewBeneficiary((prev) => ({ ...prev, accountNo: value }))} />
              <Input label="IFSC" value={newBeneficiary.ifsc} onChange={(value) => setNewBeneficiary((prev) => ({ ...prev, ifsc: value }))} />
              <div className="sm:col-span-2">
                <Input label="UPI ID (Optional)" value={newBeneficiary.upiId} onChange={(value) => setNewBeneficiary((prev) => ({ ...prev, upiId: value }))} />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setShowBeneficiaryModal(false)} className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
              <button onClick={createBeneficiary} className="brand-gradient rounded-2xl px-4 py-2.5 text-sm font-semibold text-white">Save Beneficiary</button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function UpiFields({ form, setForm, errors, beneficiaries, onScanQr }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Saved Contacts</label>
        <select
          value={form.savedContactId}
          onChange={(event) => {
            const id = event.target.value;
            const selected = beneficiaries.find((item) => item.id === id);
            setForm('savedContactId', id);
            if (selected) {
              setForm('upiId', selected.upiId || '');
              setForm('payeeName', selected.name);
            }
          }}
          className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
        >
          <option value="">Select from saved contacts</option>
          {beneficiaries.map((item) => (
            <option key={item.id} value={item.id}>{item.name} ({item.upiId || item.accountNo})</option>
          ))}
        </select>
      </div>

      <Input label="UPI ID" value={form.upiId} onChange={(value) => setForm('upiId', value)} placeholder="name@upi" error={errors.upiId} />
      <Input label="Payee Name" value={form.payeeName} onChange={(value) => setForm('payeeName', value)} placeholder="Receiver name" error={errors.payeeName} />
      <Input label="Amount" type="number" value={form.amount} onChange={(value) => setForm('amount', value)} placeholder="0.00" error={errors.amount} />
      <Input label="Note" value={form.note} onChange={(value) => setForm('note', value)} placeholder="Optional note" />
      <button type="button" onClick={onScanQr} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
        <Icon name="qr_code_scanner" />
        Scan QR
      </button>
    </div>
  );
}

function NetbankingFields({ form, setForm, errors, beneficiaries, onAddBeneficiary }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Saved Beneficiaries</label>
        <div className="flex gap-2">
          <select
            value={form.beneficiaryId}
            onChange={(event) => {
              const id = event.target.value;
              const selected = beneficiaries.find((item) => item.id === id);
              setForm('beneficiaryId', id);
              if (selected) {
                setForm('account', selected.accountNo);
                setForm('ifsc', selected.ifsc);
              }
            }}
            className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
          >
            <option value="">Choose beneficiary</option>
            {beneficiaries.map((item) => (
              <option key={item.id} value={item.id}>{item.name} - {item.accountNo}</option>
            ))}
          </select>
          <button type="button" onClick={onAddBeneficiary} className="rounded-2xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            + Add
          </button>
        </div>
      </div>

      <Input label="Beneficiary Account" value={form.account} onChange={(value) => setForm('account', value)} placeholder="Account number" error={errors.account} />
      <Input label="IFSC" value={form.ifsc} onChange={(value) => setForm('ifsc', value.toUpperCase())} placeholder="BANK0001234" error={errors.ifsc} />
      <Input label="Amount" type="number" value={form.amount} onChange={(value) => setForm('amount', value)} placeholder="0.00" error={errors.amount} />
      <Input label="Remarks" value={form.remarks} onChange={(value) => setForm('remarks', value)} placeholder="Optional remarks" />
    </div>
  );
}

function GenericBankFields({ form, setForm, errors, method }) {
  return (
    <div className="space-y-4">
      <Input label="Beneficiary Name" value={form.beneficiary} onChange={(value) => setForm('beneficiary', value)} error={errors.beneficiary} />
      <Input label="Account Number" value={form.account} onChange={(value) => setForm('account', value)} error={errors.account} />
      <Input label="IFSC" value={form.ifsc} onChange={(value) => setForm('ifsc', value.toUpperCase())} error={errors.ifsc} />
      <Input label="Amount" type="number" value={form.amount} onChange={(value) => setForm('amount', value)} error={errors.amount} />
      <Input label={`${method} Note`} value={form.remarks} onChange={(value) => setForm('remarks', value)} />
    </div>
  );
}

function Input({ label, value, onChange, placeholder, error, type = 'text' }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm outline-none ${
          error ? 'border-red-300 ring-4 ring-red-100' : 'border-slate-200 focus:border-primary-container focus:ring-4 focus:ring-blue-100'
        }`}
      />
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

function LiveInfoLine({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white/10 px-3 py-2.5">
      <span className="text-slate-300">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}

function ReceiptRow({ label, value }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function ContextTile({ label, value, icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        <Icon name={icon} className="text-base" />
        {label}
      </p>
      <p className="text-sm text-slate-700">{value}</p>
    </div>
  );
}

function PaymentSuccess({ data, onReset }) {
  return (
    <section className="mx-auto max-w-2xl rounded-[32px] border border-emerald-200 bg-white p-6 shadow-card-lg sm:p-8">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <span className="material-symbols-outlined text-5xl">check_circle</span>
      </div>
      <h2 className="mt-5 text-center font-headline text-3xl font-black text-slate-900">Payment Successful</h2>
      <p className="mt-2 text-center text-sm text-slate-500">Transaction completed and reflected instantly in your balance.</p>

      <div className="mt-6 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
        <ReceiptRow label="Reference" value={data.reference} />
        <ReceiptRow label="Beneficiary" value={data.beneficiary} />
        <ReceiptRow label="Amount" value={formatINR(data.amount)} />
        <ReceiptRow label="Method" value={data.method} />
        <ReceiptRow label="Risk" value={data.risk} />
        <ReceiptRow label="Session" value={data.sessionId} />
      </div>

      <button onClick={onReset} className="brand-gradient mt-6 w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-blue">
        Make Another Payment
      </button>
    </section>
  );
}
