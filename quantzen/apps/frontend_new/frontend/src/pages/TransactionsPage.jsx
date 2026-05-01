import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import useBankStore from '../store/bankStore';
import { formatDate, formatINR } from '../lib/format';
import {
  monitorReportAdapter,
  monitorTransactionsAdapter,
  receiptAdapter,
  transactionDetailAdapter,
} from '../api/adapters/frontendCompat';
import { useToast } from '../hooks/use-toast';

const PAGE_SIZE = 6;
const NOW_TS = Date.now();

export default function TransactionsPage() {
  const { toast } = useToast();
  const { transactions } = useBankStore();
  const [monitorTransactions, setMonitorTransactions] = useState([]);
  const [monitorSummary, setMonitorSummary] = useState(null);
  const [monitorLoaded, setMonitorLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [dateRange, setDateRange] = useState('ALL');
  const [page, setPage] = useState(1);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadMonitorData = async () => {
      const [txResponse, reportResponse] = await Promise.all([
        monitorTransactionsAdapter(),
        monitorReportAdapter(),
      ]);
      if (cancelled) return;

      if (txResponse.ok) {
        const logs = Array.isArray(txResponse.data?.logs) ? txResponse.data.logs : [];
        setMonitorTransactions(logs.map((entry) => mapMonitorEntry(entry)));
      } else {
        setMonitorTransactions([]);
      }

      if (reportResponse.ok) {
        setMonitorSummary(reportResponse.data?.summary || null);
      }

      setMonitorLoaded(true);
    };

    loadMonitorData().catch(() => {
      if (!cancelled) {
        setMonitorLoaded(true);
      }
    });

    const timer = setInterval(() => {
      loadMonitorData().catch(() => {});
    }, 6000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const sourceTransactions = useMemo(
    () => (monitorTransactions.length > 0 ? monitorTransactions : transactions),
    [monitorTransactions, transactions]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return sourceTransactions.filter((txn) => {
      const textMatch = !q || `${txn.reference} ${txn.transactionId || ''} ${txn.beneficiary || ''} ${txn.method}`.toLowerCase().includes(q);
      const typeMatch = type === 'ALL' || txn.type === type;
      const minMatch = !minAmount || txn.amount >= parseFloat(minAmount);
      const maxMatch = !maxAmount || txn.amount <= parseFloat(maxAmount);

      const txnTime = new Date(txn.createdAt).getTime();
      const dateMatch =
        dateRange === 'ALL'
          ? true
          : dateRange === '7D'
          ? NOW_TS - txnTime <= 7 * 24 * 60 * 60 * 1000
          : NOW_TS - txnTime <= 30 * 24 * 60 * 60 * 1000;

      return textMatch && typeMatch && minMatch && maxMatch && dateMatch;
    });
  }, [sourceTransactions, query, type, minAmount, maxAmount, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const downloadCsv = () => {
    const rows = [
      ['Date', 'Reference', 'Txn ID', 'Name', 'Type', 'Method', 'Amount', 'Status'],
      ...filtered.map((txn) => [
        formatDate(txn.createdAt),
        txn.reference,
        txn.transactionId || '',
        txn.beneficiary || '',
        txn.type,
        txn.method,
        txn.amount.toString(),
        txn.status,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fakebank-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadTransactionContext = async (txn) => {
    const lookupId = txn.auditId || txn.transactionId || txn.reference;
    if (!lookupId) return;

    setSelectedTxn(txn);
    setSelectedDetail(null);
    setSelectedReceipt(null);
    setDetailLoading(true);

    const detailResponse = await transactionDetailAdapter(lookupId);
    if (!detailResponse.ok || !detailResponse.data) {
      setDetailLoading(false);
      toast({
        title: 'Detail unavailable',
        description: detailResponse.message || 'Unable to load transaction detail for this row.',
      });
      return;
    }

    setSelectedDetail(detailResponse.data);

    const receiptTxId = String(detailResponse.data?.transaction_id || txn.transactionId || '');
    if (receiptTxId) {
      const receiptResponse = await receiptAdapter(receiptTxId);
      if (receiptResponse.ok) {
        setSelectedReceipt(receiptResponse.data || null);
      }
    }

    setDetailLoading(false);
  };

  useEffect(() => {
    if (monitorLoaded && monitorTransactions.length === 0) {
      toast({
        title: 'Using local history',
        description: 'Monitor feed unavailable right now, showing local transaction history.',
      });
    }
  }, [monitorLoaded, monitorTransactions.length, toast]);

  const actions = (
    <button onClick={downloadCsv} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
      Download CSV
    </button>
  );

  return (
    <AppLayout eyebrow="Records" title="Transaction History" actions={actions}>
      <section className="rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
        {monitorSummary ? (
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SummaryTile label="Total" value={monitorSummary.total} />
            <SummaryTile label="Blocked" value={monitorSummary.blocked} />
            <SummaryTile label="Authorized" value={monitorSummary.authorized} />
            <SummaryTile label="Replays" value={monitorSummary.replays} />
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search name, reference"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-primary-container focus:ring-4 focus:ring-blue-100 md:col-span-2"
          />
          <select value={dateRange} onChange={(event) => { setDateRange(event.target.value); setPage(1); }} className="rounded-2xl border border-slate-200 px-3 py-3 text-sm outline-none">
            <option value="ALL">Date Range: All</option>
            <option value="7D">Last 7 days</option>
            <option value="30D">Last 30 days</option>
          </select>
          <select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }} className="rounded-2xl border border-slate-200 px-3 py-3 text-sm outline-none">
            <option value="ALL">Type: All</option>
            <option value="FUND_TRANSFER">Fund Transfer</option>
            <option value="CC_PAYMENT">Credit Card Payment</option>
            <option value="DC_PAYMENT">Debit Card Payment</option>
            <option value="BILL_PAYMENT">Bill Payment</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={minAmount} onChange={(event) => { setMinAmount(event.target.value); setPage(1); }} placeholder="Min ₹" className="rounded-2xl border border-slate-200 px-3 py-3 text-sm outline-none" />
            <input type="number" value={maxAmount} onChange={(event) => { setMaxAmount(event.target.value); setPage(1); }} placeholder="Max ₹" className="rounded-2xl border border-slate-200 px-3 py-3 text-sm outline-none" />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                <th className="py-3 pr-3">Date</th>
                <th className="py-3 pr-3">Name</th>
                <th className="py-3 pr-3">Type</th>
                <th className="py-3 pr-3">Amount</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3">Reference</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">No transactions match current filters.</td>
                </tr>
              ) : (
                paginated.map((txn) => {
                  const canInspect = Boolean(txn.auditId || txn.transactionId);
                  const selected = selectedTxn?.reference === txn.reference;
                  return (
                    <tr
                      key={txn.auditId || txn.reference}
                      onClick={() => (canInspect ? loadTransactionContext(txn) : undefined)}
                      className={`border-b border-slate-100 last:border-none ${canInspect ? 'cursor-pointer hover:bg-slate-50' : ''} ${selected ? 'bg-blue-50/40' : ''}`}
                    >
                      <td className="py-3 pr-3 text-slate-500">{formatDate(txn.createdAt)}</td>
                      <td className="py-3 pr-3 font-medium text-slate-800">{txn.beneficiary || 'Card Payment'}</td>
                      <td className="py-3 pr-3 text-slate-600">{txn.type}</td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">{formatINR(txn.amount)}</td>
                      <td className="py-3 pr-3">
                        <span className={txn.status === 'SUCCESS' ? 'chip-success' : 'chip-pending'}>{txn.status}</span>
                      </td>
                      <td className="py-3 font-mono text-xs text-slate-500">{txn.reference}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-slate-500">
            Showing {Math.min((page - 1) * PAGE_SIZE + 1, filtered.length)}-{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 disabled:opacity-50"
            >
              Prev
            </button>
            <span className="text-sm font-semibold text-slate-700">Page {page} / {totalPages}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-[30px] border border-slate-200/70 bg-white/85 p-5 shadow-card">
        <h3 className="font-headline text-xl font-black text-slate-950">Transaction Detail</h3>
        {!selectedTxn ? (
          <p className="mt-3 text-sm text-slate-500">Select a transaction row to inspect decision metadata and receipt.</p>
        ) : detailLoading ? (
          <p className="mt-3 text-sm text-slate-500">Loading transaction detail...</p>
        ) : selectedDetail ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <DetailLine label="Transaction ID" value={selectedDetail.transaction_id || '-'} />
            <DetailLine label="Decision" value={selectedDetail.decision || '-'} />
            <DetailLine label="Profile" value={selectedDetail.profile || '-'} />
            <DetailLine label="Algorithm" value={selectedDetail.algorithm_used || '-'} />
            <DetailLine label="Authorization" value={selectedDetail.authorization_passed ? 'Passed' : 'Failed'} />
            <DetailLine label="Identity Binding" value={selectedDetail.identity_binding_passed ? 'Passed' : 'Failed'} />
            <DetailLine label="Session Binding" value={selectedDetail.session_binding_passed ? 'Passed' : 'Failed'} />
            <DetailLine label="Device Binding" value={selectedDetail.device_binding_passed ? 'Passed' : 'Failed'} />
            <DetailLine label="Lifecycle" value={selectedDetail.lifecycle_state || '-'} />
            <DetailLine label="Rejection Reason" value={selectedDetail.rejection_reason || selectedDetail.reason || '-'} />
            <DetailLine label="Receipt ID" value={selectedDetail.receipt_id || selectedReceipt?.receipt_id || '-'} />
            <DetailLine label="Service" value={selectedDetail.service_id || '-'} />
            {selectedReceipt ? <DetailLine label="Receipt Proof" value={selectedReceipt.proof?.type || '-'} /> : null}
            {selectedReceipt ? <DetailLine label="Receipt Issued At" value={selectedReceipt.issued_at || '-'} /> : null}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Detail not available for the selected row.</p>
        )}
      </section>
    </AppLayout>
  );
}

function mapMonitorEntry(entry) {
  const route = String(entry?.route || '');
  let type = 'FUND_TRANSFER';
  if (route.includes('/card/debit/pay')) type = 'DC_PAYMENT';
  else if (route.includes('/card/credit/pay')) type = 'CC_PAYMENT';
  else if (route.includes('/api/payment') && /bill|power|electric|mobile|dth|water/i.test(String(entry?.beneficiary || entry?.reason || ''))) {
    type = 'BILL_PAYMENT';
  }

  return {
    auditId: String(entry?.id || ''),
    transactionId: String(entry?.transaction_id || ''),
    reference: String(entry?.transaction_id || entry?.id || `MON-${Date.now()}`),
    beneficiary: String(entry?.beneficiary || entry?.service_name || entry?.route || 'Transaction'),
    type,
    method: String(entry?.channel || entry?.algorithm_used || 'SYSTEM'),
    amount: Number(entry?.amount || 0),
    status: entry?.decision === 'allow' ? 'SUCCESS' : 'BLOCKED',
    createdAt: String(entry?.created_at || entry?.received_at || new Date().toISOString()),
    remarks: String(entry?.reason || ''),
  };
}

function SummaryTile({ label, value }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-black text-slate-900">{value ?? '-'}</p>
    </div>
  );
}

function DetailLine({ label, value }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-900">{value || '-'}</p>
    </div>
  );
}
