import { useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';
import { formatINR } from '../lib/format';

const CATEGORIES = ['Electricity', 'Mobile', 'DTH', 'Water'];

export default function BillsPage() {
  const { toast } = useToast();
  const { billers, payBill } = useBankStore();

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [selectedBillerId, setSelectedBillerId] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [newBiller, setNewBiller] = useState({ name: '', category: 'Electricity', dueDate: '', amount: '' });

  const filteredBillers = useMemo(() => billers.filter((item) => item.category === category), [billers, category]);
  const selected = billers.find((item) => item.id === selectedBillerId);

  const addBiller = () => {
    toast({ title: 'Simulator note', description: 'Biller preview added in form. Persist can be wired to API.' });
    setCategory(newBiller.category);
    setSelectedBillerId('');
    setAmount(newBiller.amount);
    setDueDate(newBiller.dueDate);
  };

  const payNow = async () => {
    const finalName = selected?.name || newBiller.name;
    const finalAmount = parseFloat(amount || selected?.amount || 0);
    const finalDueDate = dueDate || selected?.dueDate || new Date().toISOString().slice(0, 10);

    if (!finalName || !finalAmount) {
      toast({ title: 'Missing inputs', description: 'Select a biller and amount.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const response = await payBill({
      billerName: finalName,
      amount: finalAmount,
      category,
      dueDate: finalDueDate,
    });
    setLoading(false);

    if (!response.ok) {
      toast({ title: 'Bill payment failed', description: response.message, variant: 'destructive' });
      return;
    }

    setAmount('');
    setDueDate('');
    toast({ title: 'Bill paid', description: `${finalName} paid successfully.` });
  };

  return (
    <AppLayout eyebrow="Bills" title="Bill Payments">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card lg:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Categories</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`rounded-2xl px-4 py-2 text-sm font-semibold ${item === category ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Select Biller</label>
              <select value={selectedBillerId} onChange={(event) => setSelectedBillerId(event.target.value)} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none">
                <option value="">Choose biller</option>
                {filteredBillers.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
            <Input label="Amount" type="number" value={amount} onChange={setAmount} placeholder={selected ? String(selected.amount) : '0.00'} />
            <Input label="Due Date" type="date" value={dueDate} onChange={setDueDate} />
          </div>

          <button
            onClick={payNow}
            disabled={loading}
            className="brand-gradient mt-5 rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-blue disabled:opacity-70"
          >
            {loading ? 'Processing...' : 'Pay Now'}
          </button>
        </section>

        <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Add Biller</p>
          <div className="mt-3 space-y-3">
            <Input label="Biller Name" value={newBiller.name} onChange={(value) => setNewBiller((prev) => ({ ...prev, name: value }))} />
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Category</label>
              <select value={newBiller.category} onChange={(event) => setNewBiller((prev) => ({ ...prev, category: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none">
                {CATEGORIES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
            <Input label="Expected Amount" type="number" value={newBiller.amount} onChange={(value) => setNewBiller((prev) => ({ ...prev, amount: value }))} />
            <Input label="Due Date" type="date" value={newBiller.dueDate} onChange={(value) => setNewBiller((prev) => ({ ...prev, dueDate: value }))} />
            <button onClick={addBiller} className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">
              Add Biller
            </button>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

function Input({ label, value, onChange, type = 'text', placeholder }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100"
      />
    </div>
  );
}
