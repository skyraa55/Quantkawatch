import { useEffect, useMemo, useState } from "react";
import { fetchIdentities, type IdentityEntry } from "../api/controlPlane";

export default function IdentityRegistryPage() {
  const [rows, setRows] = useState<IdentityEntry[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchIdentities("local")
      .then((res) => setRows(res.users))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load identities"));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.user_id.toLowerCase().includes(q) ||
        r.user_key_id.toLowerCase().includes(q) ||
        r.linked_device_ids.some((id) => id.toLowerCase().includes(q))
    );
  }, [rows, query]);

  return (
    <div className="pb-16 w-full">
      <div className="mb-10">
        <h1 className="text-4xl font-extrabold tracking-tight mb-2 font-manrope">Identities</h1>
        <p className="text-slate-500 max-w-lg text-sm">Live mapping of users, key IDs, and linked devices.</p>
      </div>
      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="bg-white rounded-2xl shadow-card border border-outline-variant/10 overflow-hidden mb-10">
        <div className="px-8 py-6 flex items-center justify-between border-b border-slate-100 bg-slate-50/50">
          <h3 className="text-lg font-bold font-manrope">User Mapping Registry</h3>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search user / key / device" className="pl-4 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs w-72" />
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className="bg-slate-50/30">
              <tr>
                {["User ID", "Primary Key ID", "Status", "Allowed Channels", "Linked Devices"].map((h) => (
                  <th key={h} className="px-8 py-4 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80">
              {filtered.map((user) => (
                <tr key={user.user_id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-8 py-5 text-sm font-bold">{user.user_id}</td>
                  <td className="px-8 py-5">
                    <code className="bg-slate-100 px-2 py-1 rounded text-[11px] font-mono text-slate-600 font-semibold tracking-tight">{user.user_key_id}</code>
                  </td>
                  <td className="px-8 py-5">
                    <span className={user.user_status === "active" ? "badge-success" : "badge-flagged"}>{user.user_status}</span>
                  </td>
                  <td className="px-8 py-5 text-xs">{user.allowed_channels.join(", ")}</td>
                  <td className="px-8 py-5 text-xs">{user.linked_device_ids.join(", ")}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td className="px-8 py-5 text-sm text-slate-500" colSpan={5}>
                    No identities found.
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
