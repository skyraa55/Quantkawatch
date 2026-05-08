import { useEffect, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { formatINR } from '../lib/format';
import { Link } from 'react-router-dom';
import { runGroverMpinAttackAdapter } from '../api/adapters/frontendCompat';
import { useToast } from '../hooks/use-toast';

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

export default function DashboardPage() {
  const { user, balance, creditCard, transactions, billers } = useBankStore();
  const { toast } = useToast();
  const [attackLoading, setAttackLoading] = useState(false);
  const [attackResult, setAttackResult] = useState(null);
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const QUICK_ACTIONS = [
    { icon: 'send', label: 'Send Money', path: '/payments' },
    { icon: 'receipt', label: 'Pay Bills', path: '/bills' },
    { icon: 'credit_card', label: 'My Cards', path: '/cards' },
    { icon: 'account_balance', label: 'Accounts', path: '/accounts' },
    { icon: 'history', label: 'History', path: '/transactions' },
    { icon: 'settings', label: 'Settings', path: '/profile' },
  ];

  const recentTransactions = transactions.slice(0, 6);
  const nextBill = billers?.[0];
  const canRunDemoAttack = Boolean(user?.customerId);

  const runAttack = async () => {
    if (!user?.customerId) return;
    setAttackLoading(true);
    const result = await runGroverMpinAttackAdapter(user.customerId);
    setAttackLoading(false);
    if (!result.ok) {
      toast({ title: 'Demo attack unavailable', description: result.message, variant: 'destructive' });
      return;
    }
    setAttackResult(result.data?.result || null);
    toast({ title: 'Demo complete', description: 'Controlled Grover MPIN simulation finished.' });
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-up">
        
        {/* Greeting Section */}
        <section>
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
            Good evening, {user?.fullName?.split(' ')[0]}! 👋
          </h2>
          <p className="text-sm md:text-base text-slate-500 font-medium mt-1">
            Dashboard workspace for {user?.fullName}.
          </p>
        </section>

        {/* Quick Actions */}
        <section className="grid grid-cols-3 md:grid-cols-6 gap-3 md:gap-4">
          {QUICK_ACTIONS.map((action) => (
            <Link 
              key={action.label} 
              to={action.path}
              className="flex flex-col items-center gap-3 p-4 md:p-6 bg-white rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group"
            >
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                <span className="material-symbols-outlined text-[20px] md:text-[24px]">{action.icon}</span>
              </div>
              <span className="text-[10px] md:text-xs font-black text-slate-600 uppercase tracking-widest">{action.label}</span>
            </Link>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
          
          {/* Main Dashboard Content (8 cols) */}
          <div className="lg:col-span-9 space-y-6 md:space-y-8">
            
            {/* Top Stat Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Total Balance Card */}
              <div className="rounded-[2.5rem] bg-white border border-slate-100 p-8 shadow-sm flex flex-col justify-between min-h-[220px]">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Balance</p>
                    <span className="text-[10px] font-bold px-2 py-1 bg-slate-50 border border-slate-100 rounded-lg text-slate-400">₹ INR</span>
                  </div>
                  <h3 className="text-3xl font-black text-slate-900 tracking-tight">{formatINR(balance)}</h3>
                  <p className="text-[10px] font-mono text-slate-400 mt-2">{user?.customerId}</p>
                </div>
                <div className="flex gap-3 mt-6">
                  <Link to="/payments" className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest text-center shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">swap_horiz</span> Transfer
                  </Link>
                  <Link to="/cards" className="px-4 py-3 rounded-xl border border-slate-200 text-slate-900 text-[11px] font-black uppercase tracking-widest flex items-center justify-center hover:bg-slate-50 transition-all">
                    <span className="material-symbols-outlined text-[16px]">credit_card</span>
                  </Link>
                </div>
              </div>

              {/* Total Spend (Orange Card) */}
              <div className="rounded-[2.5rem] brand-gradient p-8 text-white shadow-2xl shadow-orange-500/20 min-h-[220px] relative overflow-hidden">
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/60">Total Spend</p>
                      <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
                    </div>
                    <h3 className="text-3xl font-black tracking-tight">{formatINR(21300)}</h3>
                    <p className="text-[11px] font-bold text-white/60 mt-2">4 transactions</p>
                  </div>
                  <div className="mt-auto h-1 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-white w-2/3 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Fund Transfers Card */}
              <div className="rounded-[2.5rem] bg-white border border-slate-100 p-8 shadow-sm min-h-[220px] flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Fund Transfers</p>
                  <span className="material-symbols-outlined text-[20px] text-slate-300">sync_alt</span>
                </div>
                <h3 className="text-3xl font-black text-slate-900 tracking-tight">{formatINR(17800)}</h3>
                <p className="text-[11px] font-bold text-slate-400 mt-2">3 sent</p>
                <div className="mt-auto flex -space-x-2">
                  {[1,2,3].map(i => (
                    <div key={i} className="h-8 w-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">U{i}</div>
                  ))}
                </div>
              </div>
            </div>

            {/* Middle Stat Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
               {/* 30-Day Spend */}
               <div className="rounded-[2rem] bg-white border border-slate-100 p-6 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">30-Day Spend</p>
                <h4 className="text-xl font-black text-slate-900">{formatINR(21300)}</h4>
                <div className="mt-4 flex items-center gap-2">
                  <div className="h-1 flex-1 bg-slate-100 rounded-full">
                    <div className="h-full bg-primary w-1/3 rounded-full" />
                  </div>
                  <span className="text-[9px] font-bold text-slate-400">12% of bal</span>
                </div>
              </div>

              {/* Bill Payments */}
              <div className="rounded-[2rem] bg-white border border-slate-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Bill Payments</p>
                  <span className="material-symbols-outlined text-[18px] text-slate-300">receipt</span>
                </div>
                <h4 className="text-xl font-black text-slate-900">{formatINR(0)}</h4>
                <p className="text-[10px] font-bold text-slate-400 mt-1">0 bills paid</p>
              </div>

              {/* Card Payments */}
              <div className="rounded-[2rem] bg-white border border-slate-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Card Payments</p>
                  <span className="material-symbols-outlined text-[18px] text-slate-300">credit_card</span>
                </div>
                <h4 className="text-xl font-black text-slate-900">{formatINR(3500)}</h4>
                <p className="text-[10px] font-bold text-slate-400 mt-1">1 card payment</p>
              </div>
            </div>

            <section className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Grover MPIN Demo Attack</h3>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Demo only</span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Controlled simulator demonstrating search risk for short MPINs.
              </p>
              <button
                type="button"
                disabled={!canRunDemoAttack || attackLoading}
                onClick={runAttack}
                className="rounded-xl bg-slate-900 text-white px-4 py-2 text-[11px] font-black uppercase tracking-widest disabled:opacity-50"
              >
                {attackLoading ? 'Running...' : 'Run Grover MPIN Demo Attack'}
              </button>
              {attackResult && (
                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs space-y-1">
                  <p><b>Customer:</b> {attackResult.customerId}</p>
                  <p><b>Status:</b> {attackResult.success ? 'Success' : 'Failed'}</p>
                  <p><b>Guessed MPIN:</b> {attackResult.guessedMpin || 'N/A'}</p>
                  <p><b>Probability:</b> {attackResult.probability}</p>
                  <p><b>Iterations:</b> {attackResult.iterations}</p>
                  <p><b>Time:</b> {attackResult.durationMs} ms</p>
                </div>
              )}
            </section>

            {/* Recent Activities Table */}
            <section className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-lg font-black text-slate-900 tracking-tight uppercase tracking-widest text-sm">Recent Activities</h3>
                <Link to="/transactions" className="text-[10px] font-black uppercase tracking-widest text-primary hover:underline">View All</Link>
              </div>
              
              <div className="overflow-x-auto -mx-2">
                <table className="w-full text-left border-separate border-spacing-y-3">
                  <thead>
                    <tr className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                      <th className="pb-4 pl-4">Reference</th>
                      <th className="pb-4">Activity</th>
                      <th className="pb-4">Amount</th>
                      <th className="pb-4">Status</th>
                      <th className="pb-4 pr-4">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTransactions.map((tx) => (
                      <tr key={tx.reference} className="group hover:bg-slate-50 transition-colors">
                        <td className="py-4 pl-4 rounded-l-2xl border-y border-l border-transparent group-hover:border-slate-100">
                          <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">{tx.reference}</span>
                        </td>
                        <td className="py-4 border-y border-transparent group-hover:border-slate-100">
                          <div className="flex items-center gap-3">
                            <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${tx.type === 'DEBIT' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                              <span className="material-symbols-outlined text-[16px]">{tx.type === 'DEBIT' ? 'arrow_outward' : 'arrow_downward'}</span>
                            </div>
                            <span className="text-sm font-bold text-slate-900">{tx.description}</span>
                          </div>
                        </td>
                        <td className="py-4 border-y border-transparent group-hover:border-slate-100">
                          <span className={`text-sm font-black ${tx.type === 'DEBIT' ? 'text-slate-900' : 'text-emerald-600'}`}>
                            {formatINR(tx.amount)}
                          </span>
                        </td>
                        <td className="py-4 border-y border-transparent group-hover:border-slate-100">
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span className="text-[11px] font-black text-emerald-600 uppercase tracking-widest">Completed</span>
                          </div>
                        </td>
                        <td className="py-4 pr-4 rounded-r-2xl border-y border-r border-transparent group-hover:border-slate-100">
                          <span className="text-[11px] font-bold text-slate-400">{new Date(tx.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Right Sidebar (3 cols) */}
          <div className="lg:col-span-3 space-y-6 md:space-y-8">
            
            {/* My Card Preview */}
            <section className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">My Card</h3>
                <Link to="/cards" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Manage</Link>
              </div>
              <div className="relative h-40 w-full rounded-2xl brand-gradient p-6 text-white overflow-hidden shadow-lg group">
                <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:opacity-40 transition-opacity">
                  <Icon name="contactless" className="text-3xl" />
                </div>
                <div className="mt-8">
                  <p className="text-[10px] font-mono tracking-[0.3em] opacity-80">•••• •••• •••• 4291</p>
                  <p className="text-sm font-black mt-2 uppercase tracking-widest">{user?.fullName}</p>
                </div>
                <div className="absolute bottom-6 right-6">
                  <span className="px-2 py-1 rounded bg-white/20 text-[8px] font-black uppercase tracking-widest">Active</span>
                </div>
              </div>
            </section>

            {/* Spending Trend */}
            <section className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-6">Spending Trend</p>
              <div className="flex items-end gap-3 h-32 mb-4">
                <div className="flex-1 bg-primary rounded-xl h-[60%] relative group">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] font-black px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition">MAR</div>
                </div>
                <div className="flex-1 bg-slate-900 rounded-xl h-[90%] relative group">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] font-black px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition">APR</div>
                </div>
              </div>
              <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <span>Mar</span>
                <span>Apr</span>
              </div>
            </section>

            {/* Account Snapshot */}
            <section className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Account Snapshot</h3>
                <Link to="/profile" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Manage</Link>
              </div>
              <div className="space-y-6">
                <SnapshotItem label="Customer ID" value={user?.customerId} mono />
                <SnapshotItem label="Account No." value={user?.accountNumber} mono />
                <SnapshotItem label="Credit Limit" value={formatINR(creditCard.limit)} />
                <SnapshotItem label="Available Credit" value={formatINR(creditCard.limit - creditCard.outstanding)} />
                <SnapshotItem label="Min Due" value={formatINR(creditCard.minDue)} />
              </div>
            </section>

            {/* Upcoming Bill */}
            {nextBill && (
              <section className="bg-amber-50 border border-amber-100 rounded-[2.5rem] p-8">
                <div className="flex items-center justify-between mb-6">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">Upcoming Bill</p>
                  <Link to="/bills" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Pay Now</Link>
                </div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="h-12 w-12 rounded-2xl bg-white flex items-center justify-center text-amber-600 shadow-sm">
                    <span className="material-symbols-outlined text-[24px]">electric_bolt</span>
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">{nextBill.name}</h4>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Due {new Date(nextBill.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</p>
                  </div>
                </div>
                <p className="text-2xl font-black text-slate-900">{formatINR(nextBill.amount)}</p>
              </section>
            )}
        </div>
      </div>
    </div>
  );
}

function SnapshotItem({ label, value, mono }) {
  return (
    <div>
      <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">{label}</p>
      <p className={`text-sm font-bold text-slate-900 ${mono ? 'font-mono tracking-tighter' : ''}`}>{value}</p>
    </div>
  );
}
