import { useEffect, useState } from "react";
import { fetchKeys } from "../api/controlPlane";

export default function KeysPage() {
  const [environment, setEnvironment] = useState<"local" | "uat" | "prod">("local");
  const [rows, setRows] = useState<Array<{ key_id: string; algorithm: string; provider: string; version: string; status: string; created_at: string }>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchKeys(environment)
      .then((response) => {
        setRows(response.keys);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load keys"));
  }, [environment]);

  return (
    <div className="pb-16">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Key Registry</h2>
        <p className="text-slate-500 text-sm">Post-quantum key configuration and environment scope.</p>
      </div>
      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}
      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden mb-8">
        <div className="p-6 border-b border-slate-100 flex items-center gap-4">
          <label className="text-sm font-bold text-slate-700">Environment:</label>
          <select className="border-slate-200 rounded-lg text-sm bg-slate-50 px-3 py-1.5" value={environment} onChange={(e) => setEnvironment(e.target.value as "local" | "uat" | "prod")}>
            <option value="local">local</option>
            <option value="uat">uat</option>
            <option value="prod">prod</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {["Key ID", "Algorithm", "Provider", "Version", "Status", "Created"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((k) => (
                <tr key={k.key_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-mono text-sm font-medium text-slate-700">{k.key_id}</span>
                  </td>
                  <td className="px-6 py-4 text-sm">{k.algorithm}</td>
                  <td className="px-6 py-4 text-xs font-mono">{k.provider}</td>
                  <td className="px-6 py-4 text-xs font-mono">{k.version}</td>
                  <td className="px-6 py-4 text-xs">{k.status}</td>
                  <td className="px-6 py-4 text-xs font-mono">{new Date(k.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={6}>
                    No keys found.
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
