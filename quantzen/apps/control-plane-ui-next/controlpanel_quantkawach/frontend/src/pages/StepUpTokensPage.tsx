import { useEffect, useMemo, useState } from "react";
import { fetchStepUpTokens, type StepUpTokenEntry } from "../api/controlPlane";

export default function StepUpTokensPage() {
  const [rows, setRows] = useState<StepUpTokenEntry[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchStepUpTokens()
      .then((res) => {
        setRows(res.tokens);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load step-up tokens"));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (t) =>
        t.token_id.toLowerCase().includes(q) ||
        t.user_id.toLowerCase().includes(q) ||
        (t.service_id ?? "").toLowerCase().includes(q) ||
        t.profile.toLowerCase().includes(q)
    );
  }, [rows, query]);

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Step-Up Tokens</h2>
        <p className="text-slate-500 text-sm">Token issuance and lifecycle view for step-up authorization controls.</p>
      </div>

      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <h3 className="font-bold font-manrope text-on-surface">Issued Tokens</h3>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-4 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs w-64"
            placeholder="Search token / user / service"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[1080px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {["Token ID", "User", "Profile", "Service", "Status", "Issued", "Expires"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => (
                <tr key={t.token_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-xs font-mono">{t.token_id}</td>
                  <td className="px-6 py-4 text-xs">{t.user_id}</td>
                  <td className="px-6 py-4 text-xs font-mono">{t.profile}</td>
                  <td className="px-6 py-4 text-xs font-mono">{t.service_id ?? "-"}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className={t.status.toLowerCase() === "active" ? "badge-success" : "badge-monitored"}>{t.status}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono">{new Date(t.issued_at).toLocaleString()}</td>
                  <td className="px-6 py-4 text-xs font-mono">{new Date(t.expires_at).toLocaleString()}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={7}>
                    No step-up tokens found.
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
