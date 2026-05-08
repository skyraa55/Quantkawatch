import { useMemo, useState } from 'react';
import useBankStore from '../store/bankStore';
import { useToast } from '../hooks/use-toast';

const CATEGORIES = [
  { id: 'Electricity', icon: 'electric_bolt' },
  { id: 'Mobile', icon: 'smartphone' },
  { id: 'DTH', icon: 'tv' },
  { id: 'Water', icon: 'water_drop' }
];

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function BillsPage() {
  const { toast } = useToast();
  const { billers, payBill } = useBankStore();

  const [category, setCategory] = useState('Electricity');
  const [selectedBillerId, setSelectedBillerId] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [newBiller, setNewBiller] = useState({ name: '', category: 'Electricity', dueDate: '', amount: '' });

  const filteredBillers = useMemo(() => billers.filter((item) => item.category === category), [billers, category]);
  const selected = billers.find((item) => item.id === selectedBillerId);

  const addBiller = () => {
    toast({ title: 'Preview Mode', description: 'Biller details auto-filled in the payment form.' });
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
      toast({ title: 'Missing Information', description: 'Please select a biller and enter the amount.', variant: 'destructive' });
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
      toast({ title: 'Transaction Failed', description: response.message, variant: 'destructive' });
      return;
    }

    setAmount('');
    setDueDate('');
    toast({ title: 'Bill Settle Successful', description: `${finalName} payment of ₹${finalAmount} processed.` });
  };

  return (
    <div className="animate-fade-up space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        
        {/* Main Payment Section */}
        <section className="bg-white rounded-[3rem] border border-slate-100 p-8 md:p-10 shadow-sm lg:col-span-8">
          <div className="mb-10">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Bill Pay Hub</h2>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Settle utilities and subscriptions</p>
          </div>

          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 mb-4 ml-1">Categories</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
            {CATEGORIES.map((item) => (
              <button
                key={item.id}
                onClick={() => setCategory(item.id)}
                className={`flex flex-col items-center gap-3 p-5 rounded-[2rem] border-2 transition-all active:scale-95 ${
                  item.id === category 
                    ? 'border-primary bg-primary/5 text-primary shadow-lg shadow-primary/10' 
                    : 'border-slate-50 bg-slate-50 text-slate-400 hover:border-slate-200'
                }`}
              >
                <Icon name={item.icon} className="text-2xl" />
                <span className="text-[10px] font-black uppercase tracking-widest">{item.id}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Select Biller</label>
              <div className="relative group">
                <Icon name="business_center" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
                <select 
                  value={selectedBillerId} 
                  onChange={(e) => setSelectedBillerId(e.target.value)} 
                  className="w-full rounded-2xl border-2 border-transparent bg-slate-50 pl-12 pr-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition-all focus:border-primary/20 focus:bg-white shadow-inner appearance-none cursor-pointer"
                >
                  <option value="">Choose registered biller</option>
                  {filteredBillers.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <Icon name="expand_more" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <Input label="Transaction Amount" type="number" value={amount} onChange={setAmount} placeholder={selected ? String(selected.amount) : '0.00'} icon="payments" />
            <Input label="Due Date" type="date" value={dueDate} onChange={setDueDate} icon="event" />
          </div>

          <button
            onClick={payNow}
            disabled={loading}
            className="brand-gradient mt-10 w-full rounded-[1.5rem] py-5 text-xs font-black uppercase tracking-[0.2em] text-white shadow-orange-lg hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading ? 'Executing Settlement...' : 'Process Bill Payment'}
          </button>
        </section>

        {/* Quick Add Sidebar */}
        <section className="bg-white rounded-[3rem] border border-slate-100 p-8 md:p-10 shadow-sm lg:col-span-4 h-fit">
          <div className="mb-8">
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Quick Add</h3>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Register new utility</p>
          </div>
          
          <div className="space-y-6">
            <Input label="Biller Name" value={newBiller.name} onChange={(v) => setNewBiller((p) => ({ ...p, name: v }))} placeholder="e.g. Tata Power" icon="badge" />
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Category</label>
              <div className="relative group">
                <Icon name="category" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
                <select 
                  value={newBiller.category} 
                  onChange={(e) => setNewBiller((p) => ({ ...p, category: e.target.value }))} 
                  className="w-full rounded-2xl border-2 border-transparent bg-slate-50 pl-12 pr-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition-all focus:border-primary/20 focus:bg-white shadow-inner appearance-none cursor-pointer"
                >
                  {CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}
                </select>
                <Icon name="expand_more" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <Input label="Amount" type="number" value={newBiller.amount} onChange={(v) => setNewBiller((p) => ({ ...p, amount: v }))} placeholder="Expected amount" icon="payments" />
            <Input label="Initial Due" type="date" value={newBiller.dueDate} onChange={(v) => setNewBiller((p) => ({ ...p, dueDate: v }))} icon="event" />
            
            <button 
              onClick={addBiller} 
              className="w-full mt-4 py-4 rounded-2xl border border-slate-100 bg-white text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-900 hover:text-white transition-all active:scale-95"
            >
              Add Biller
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', placeholder, icon }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{label}</label>
      <div className="relative group">
        <Icon name={icon} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors text-[20px]" />
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-2xl border-2 border-transparent bg-slate-50 pl-12 pr-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition-all focus:border-primary/20 focus:bg-white shadow-inner"
        />
      </div>
    </div>
  );
}
