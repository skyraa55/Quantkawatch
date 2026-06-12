import { useEffect, useMemo, useState } from "react";
import { fetchSessions, type SessionEntry } from "../api/controlPlane";

export default function SessionsPage() {
  const [rows, setRows] = useState<SessionEntry[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSessions()
      .then((res) => {
        setRows(res.sessions);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load sessions"));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (s) =>
        s.session_id.toLowerCase().includes(q) ||
        s.user_id.toLowerCase().includes(q) ||
        s.device_id.toLowerCase().includes(q) ||
        s.channel.toLowerCase().includes(q)
    );
  }, [rows, query]);

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Session Registry</h2>
        <p className="text-slate-500 text-sm">Live active and historical session records from middleware.</p>
      </div>

      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <h3 className="font-bold font-manrope text-on-surface">Active Sessions</h3>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-4 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs w-64"
            placeholder="Search session / user / device"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[920px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {["Session ID", "User", "Device", "Channel", "Status", "Expires"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.session_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-xs font-mono">{s.session_id}</td>
                  <td className="px-6 py-4 text-xs">{s.user_id}</td>
                  <td className="px-6 py-4 text-xs font-mono">{s.device_id}</td>
                  <td className="px-6 py-4 text-xs uppercase">{s.channel}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className={s.status.toLowerCase() === "active" ? "badge-success" : "badge-monitored"}>{s.status}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono">{new Date(s.expires_at).toLocaleString()}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={6}>
                    No sessions found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
