import { useEffect, useMemo, useState } from "react";
import { fetchDevices, type DeviceEntry } from "../api/controlPlane";

export default function DeviceRegistryPage() {
  const [rows, setRows] = useState<DeviceEntry[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDevices("local")
      .then((res) => setRows(res.devices))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load devices"));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((d) => d.device_id.toLowerCase().includes(q) || d.user_id.toLowerCase().includes(q) || d.tpm_key_id.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <div className="pb-16">
      <section className="flex justify-between items-end mb-10">
        <div>
          <p className="text-primary font-bold text-xs tracking-widest uppercase mb-2">Infrastructure Control</p>
          <h1 className="text-4xl font-headline font-extrabold tracking-tight text-on-surface font-manrope">Device Registry</h1>
        </div>
      </section>
      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="bg-white rounded-2xl overflow-hidden shadow-card border border-outline-variant/10">
        <div className="px-8 py-6 flex items-center justify-between bg-slate-50/50 border-b border-slate-100">
          <h3 className="font-headline font-bold text-lg font-manrope">Active Device Inventory</h3>
          <input value={query} onChange={(e) => setQuery(e.target.value)} className="pl-4 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs w-64" placeholder="Search device / user / TPM key" />
        </div>
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-white border-b border-slate-100">
                {["Device ID", "User", "Status", "Trust", "TPM Key", "Attestation", "Channels"].map((h) => (
                  <th key={h} className="px-8 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((d) => (
                <tr key={d.device_id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-8 py-5 font-mono text-xs">{d.device_id}</td>
                  <td className="px-8 py-5 text-xs">{d.user_id}</td>
                  <td className="px-8 py-5 text-xs">
                    <span className={d.status === "active" ? "badge-success" : "badge-flagged"}>{d.status}</span>
                  </td>
                  <td className="px-8 py-5 text-xs">{d.trust_level}</td>
                  <td className="px-8 py-5 text-xs font-mono">{d.tpm_key_id}</td>
                  <td className="px-8 py-5 text-xs">{d.tpm_attestation}</td>
                  <td className="px-8 py-5 text-xs">{d.allowed_channels.join(", ")}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td className="px-8 py-5 text-sm text-slate-500" colSpan={7}>
                    No devices found.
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
