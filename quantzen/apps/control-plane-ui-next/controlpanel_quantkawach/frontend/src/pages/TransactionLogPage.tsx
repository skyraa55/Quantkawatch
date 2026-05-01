import { useEffect, useMemo, useState } from "react";
import { fetchAuditLogs, fetchTransactionDetail, type AuditRecord } from "../api/controlPlane";

export default function TransactionLogPage() {
  const [rows, setRows] = useState<AuditRecord[]>([]);
  const [filter, setFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("All Channels");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<unknown>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  async function load() {
    try {
      const response = await fetchAuditLogs();
      setRows(response.logs);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const channels = useMemo(() => ["All Channels", ...Array.from(new Set(rows.map((t) => t.channel).filter(Boolean) as string[])).sort()], [rows]);
  const filtered = useMemo(
    () =>
      rows.filter((t) => {
        const q = filter.toLowerCase();
        const matchText =
          t.transaction_id.toLowerCase().includes(q) ||
          (t.reason ?? "").toLowerCase().includes(q) ||
          (t.service_name ?? t.service_id ?? "").toLowerCase().includes(q);
        const matchChannel = channelFilter === "All Channels" || t.channel === channelFilter;
        return matchText && matchChannel;
      }),
    [rows, filter, channelFilter]
  );

  const totalVolume = rows.filter((t) => t.decision === "allow").reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const authorized = rows.filter((t) => t.decision === "allow").length;
  const blocked = rows.filter((t) => t.decision === "block").length;

  async function openDetail(id: string) {
    try {
      const data = await fetchTransactionDetail(id);
      setDetail(data);
      setDetailOpen(true);
    } catch {
      setDetail({ error: "Failed to load detail" });
      setDetailOpen(true);
    }
  }

  return (
    <div className="pb-16">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Transaction Log</h2>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Live from middleware audit feed</span>
          </div>
        </div>
        <button onClick={() => void load()} className="flex items-center gap-2 px-4 py-2 bg-white border border-outline-variant/30 rounded-lg text-sm font-medium">
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            sync
          </span>
          Refresh
        </button>
      </div>

      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Kpi label="Total Volume (allow)" value={`₹${Math.round(totalVolume).toLocaleString("en-IN")}`} />
        <Kpi label="Authorized" value={authorized.toLocaleString()} />
        <Kpi label="Blocked" value={blocked.toLocaleString()} />
      </div>

      <div className="bg-white p-4 rounded-xl shadow-card border border-outline-variant/10 mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="text-[10px] uppercase tracking-widest text-slate-400 block mb-1">Search Identifier</label>
          <input
            className="w-full px-4 py-2 bg-surface-container-low border border-outline-variant/10 rounded-lg text-sm"
            placeholder="TXN_ID / reason / service"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="w-56">
          <label className="text-[10px] uppercase tracking-widest text-slate-400 block mb-1">Channel</label>
          <select className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg text-sm py-2 px-3" value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)}>
            {channels.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full border-collapse text-left min-w-[1000px]">
            <thead>
              <tr className="bg-surface-container-low/50 border-b border-outline-variant/10">
                {["Transaction ID", "Timestamp", "Service", "Amount", "Channel", "Decision", "Actions"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[11px] uppercase tracking-widest text-slate-400 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs">{t.transaction_id}</td>
                  <td className="px-6 py-4 text-xs">{new Date(t.received_at).toLocaleString()}</td>
                  <td className="px-6 py-4 text-xs">{t.service_name ?? t.service_id ?? "-"}</td>
                  <td className="px-6 py-4 text-xs">₹{Number(t.amount).toLocaleString("en-IN")}</td>
                  <td className="px-6 py-4 text-xs">{t.channel ?? "-"}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className={t.decision === "allow" ? "badge-success" : "badge-blocked"}>{t.decision}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => void openDetail(t.id)} className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20">
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? <div className="px-6 py-12 text-center text-slate-400 text-sm">No transactions match your filter.</div> : null}
        </div>
      </div>

      {detailOpen ? (
        <div className="fixed inset-0 z-50 bg-black/40 p-4 md:p-10" onClick={() => setDetailOpen(false)}>
          <div className="bg-white rounded-2xl h-full overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Transaction Detail</h3>
              <button className="text-sm font-bold text-slate-500" onClick={() => setDetailOpen(false)}>
                Close
              </button>
            </div>
            <pre className="text-xs overflow-auto bg-slate-50 p-4 rounded-xl">{JSON.stringify(detail, null, 2)}</pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi-card">
      <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <h3 className="text-3xl font-extrabold font-manrope text-on-surface">{value}</h3>
    </div>
  );
}
