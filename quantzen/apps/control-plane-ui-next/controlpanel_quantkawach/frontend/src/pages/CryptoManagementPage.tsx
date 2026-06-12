import { useEffect, useState } from "react";
import { fetchCryptoCapabilities } from "../api/controlPlane";

export default function CryptoManagementPage() {
  const [items, setItems] = useState<Array<{ algorithm: string; status: "real" | "local-demo" | "unavailable"; provider: string; notes: string }>>(
    []
  );
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCryptoCapabilities()
      .then((res) => setItems(res.capabilities))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load crypto capabilities"));
  }, []);

  return (
    <div className="pb-16 w-full">
      <div className="mb-10">
        <h2 className="text-4xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Crypto Capabilities</h2>
        <p className="text-on-surface-variant font-body text-sm max-w-2xl leading-relaxed">Live algorithm capability registry from middleware.</p>
      </div>
      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}
      <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="font-bold font-manrope text-on-surface">Algorithm Registry</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                {["Algorithm", "Status", "Provider", "Notes"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((a) => (
                <tr key={a.algorithm}>
                  <td className="px-6 py-4 text-sm font-bold font-mono">{a.algorithm}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className={a.status === "real" ? "badge-success" : a.status === "local-demo" ? "badge-monitored" : "badge-flagged"}>{a.status}</span>
                  </td>
                  <td className="px-6 py-4 text-xs">{a.provider}</td>
                  <td className="px-6 py-4 text-xs">{a.notes}</td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={4}>
                    No capabilities found.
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
