import { useMemo, useState } from 'react';
import useBankStore from '../store/bankStore';
import { formatDate, formatINR } from '../lib/format';

const PAGE_SIZE = 10;

function Icon({ name, className = '' }) {
  return <span className={`material-symbols-outlined ${className}`}>{name}</span>;
}

const TYPE_META = {
  FUND_TRANSFER: { icon: 'swap_horiz', color: 'bg-blue-50 text-blue-600', label: 'Transfer' },
  CC_PAYMENT: { icon: 'credit_card', color: 'bg-purple-50 text-purple-600', label: 'Card' },
  BILL_PAYMENT: { icon: 'receipt_long', color: 'bg-amber-50 text-amber-600', label: 'Bill' },
};

export default function TransactionsPage() {
  const { transactions } = useBankStore();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return transactions.filter((txn) => {
      const textMatch = !q || `${txn.reference} ${txn.beneficiary || ''} ${txn.method}`.toLowerCase().includes(q);
      const typeMatch = type === 'ALL' || txn.type === type;
      return textMatch && typeMatch;
    });
  }, [transactions, query, type]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const downloadCsv = () => {
    const rows = [
      ['Date', 'Reference', 'Name', 'Type', 'Amount', 'Status'],
      ...filtered.map((t) => [formatDate(t.createdAt), t.reference, t.beneficiary || '', t.type, t.amount, t.status]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
      download: `FAKEBANK-${new Date().toISOString().slice(0, 10)}.csv`,
    });
    a.click();
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-up">
      
      {/* Filter Section */}
      <section className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 p-4 md:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1 group">
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search by reference, merchant or method…"
              className="w-full bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white rounded-2xl py-3.5 pl-12 pr-4 text-sm font-bold text-slate-900 outline-none transition-all shadow-inner"
            />
          </div>
          
          <div className="flex gap-3">
            <select 
              value={type} 
              onChange={(e) => { setType(e.target.value); setPage(1); }}
              className="rounded-2xl border-2 border-transparent bg-slate-50 px-6 py-3.5 text-xs font-black uppercase tracking-widest text-slate-600 outline-none hover:bg-slate-100 focus:border-primary/20 focus:bg-white transition-all cursor-pointer"
            >
              <option value="ALL">All Activity</option>
              <option value="FUND_TRANSFER">Transfers</option>
              <option value="CC_PAYMENT">Card Activity</option>
              <option value="BILL_PAYMENT">Bill Payments</option>
            </select>
            
            <button onClick={downloadCsv} className="flex items-center gap-2 rounded-2xl bg-slate-900 text-white px-6 py-3.5 text-xs font-black uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all shadow-lg">
              <Icon name="download" className="text-lg" /> Export
            </button>
          </div>
        </div>
      </section>

      {/* Transactions Ledger */}
      <section className="bg-white rounded-[2.5rem] md:rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-0">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                <th className="px-8 py-5">Recipient / Activity</th>
                <th className="px-8 py-5">Reference</th>
                <th className="px-8 py-5">Date</th>
                <th className="px-8 py-5">Type</th>
                <th className="px-8 py-5">Status</th>
                <th className="px-8 py-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-24 text-center">
                    <div className="flex flex-col items-center opacity-20">
                      <Icon name="search_off" className="text-6xl mb-4" />
                      <p className="text-sm font-black uppercase tracking-widest">No matching activities</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((txn) => {
                  const meta = TYPE_META[txn.type] || { icon: 'account_balance_wallet', color: 'bg-slate-100 text-slate-500 ', label: txn.type };
                  return (
                    <tr key={txn.reference} className="group hover:bg-slate-50 transition-colors">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${meta.color} group-hover:scale-110 transition-transform shadow-sm`}>
                            <Icon name={meta.icon} className="text-[20px]" />
                          </div>
                          <span className="text-sm font-black text-slate-900">{txn.beneficiary || 'Merchant Payment'}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-tighter">{txn.reference}</span>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-[11px] font-bold text-slate-500">{new Date(txn.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </td>
                      <td className="px-8 py-6">
                        <span className="px-3 py-1 rounded-full bg-slate-100 text-[9px] font-black uppercase tracking-widest text-slate-500">{meta.label}</span>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                          <span className={`h-1.5 w-1.5 rounded-full ${txn.status === 'SUCCESS' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                          <span className={`text-[10px] font-black uppercase tracking-widest ${txn.status === 'SUCCESS' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {txn.status === 'SUCCESS' ? 'Completed' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <span className="text-sm md:text-base font-black text-slate-900">{formatINR(txn.amount)}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="bg-slate-50/50 px-8 py-6 flex items-center justify-between border-t border-slate-100">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Showing {Math.min((page - 1) * PAGE_SIZE + 1, filtered.length)} – {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
          </p>
          <div className="flex items-center gap-4">
            <button 
              disabled={page <= 1} 
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-10 w-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-primary hover:border-primary/30 disabled:opacity-30 transition-all active:scale-90"
            >
              <Icon name="chevron_left" />
            </button>
            <span className="text-[11px] font-black text-slate-900">{page} / {totalPages}</span>
            <button 
              disabled={page >= totalPages} 
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-10 w-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-primary hover:border-primary/30 disabled:opacity-30 transition-all active:scale-90"
            >
              <Icon name="chevron_right" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
