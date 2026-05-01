import { useEffect, useState } from "react";
import { fetchAuditReport } from "../api/controlPlane";

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<Array<[string, number]>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAuditReport()
      .then((response) => {
        setEvents(Object.entries(response.securityEvents ?? {}).sort((a, b) => b[1] - a[1]));
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load security events"));
  }, []);

  return (
    <div className="pb-16 w-full">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Security Events</h2>
        <p className="text-slate-500 text-sm">Real-time event aggregation from middleware audit reporting.</p>
      </div>

      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <div className="glass-panel rounded-3xl shadow-premium overflow-hidden border border-slate-100/50">
        <div className="px-8 py-6 border-b border-slate-100/50 flex justify-between items-center">
          <h3 className="font-manrope font-black text-lg text-slate-900 uppercase tracking-tight">Event Frequency</h3>
        </div>
        <div className="divide-y divide-slate-100/50">
          {events.length === 0 ? (
            <div className="px-8 py-8 text-sm text-slate-500">No blocked security events recorded yet.</div>
          ) : (
            events.map(([eventName, count]) => (
              <div key={eventName} className="px-8 py-5 flex items-center gap-6 hover:bg-slate-50/50 transition-all">
                <div className="flex-shrink-0 w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-slate-600" style={{ fontVariationSettings: "'FILL' 1" }}>
                    gpp_maybe
                  </span>
                </div>
                <div className="flex-grow">
                  <div className="font-bold text-slate-900">{eventName}</div>
                  <p className="text-xs text-slate-500">Observed via audit pipeline</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-2xl font-black text-slate-900">{count}</div>
                  <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Count</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
