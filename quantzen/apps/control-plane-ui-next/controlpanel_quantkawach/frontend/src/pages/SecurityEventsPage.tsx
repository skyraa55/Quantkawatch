import { useEffect, useState } from "react";
import { fetchAuditReport, fetchRecentSecurityEvents, type DemoAttackSecurityEvent } from "../api/controlPlane";

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<Array<[string, number]>>([]);
  const [groverEvents, setGroverEvents] = useState<DemoAttackSecurityEvent[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchAuditReport(), fetchRecentSecurityEvents(50)])
      .then(([response, recentSecurity]) => {
        const groverCounts = (recentSecurity.events ?? []).reduce<Record<string, number>>((acc, event) => {
          const key = event.status === "blocked" ? `grover_blocked: ${event.reason}` : "grover_success: vulnerable_mpin_matched";
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {});
        const mergedCounts = {
          ...(response.securityEvents ?? {}),
          ...groverCounts
        };
        setEvents(Object.entries(mergedCounts).sort((a, b) => b[1] - a[1]));
        setGroverEvents(recentSecurity.events ?? []);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load security events"));
  }, []);

  const groverTotal = groverEvents.length;
  const groverBlocked = groverEvents.filter((event) => event.status === "blocked").length;
  const groverSuccess = groverEvents.filter((event) => event.status === "success").length;
  const groverUniqueCustomers = new Set(groverEvents.map((event) => event.customerId)).size;
  const groverBlockRate = groverTotal === 0 ? 0 : Number(((groverBlocked / groverTotal) * 100).toFixed(1));

  return (
    <div className="pb-16 w-full">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold font-manrope tracking-tight text-on-surface mb-2">Security Events</h2>
        <p className="text-slate-500 text-sm">Real-time event aggregation from middleware audit reporting.</p>
      </div>

      {error ? <p className="text-sm text-red-600 mb-4">{error}</p> : null}

      <section className="glass-panel rounded-3xl shadow-premium overflow-hidden border border-slate-100/50 mb-8">
        <div className="px-8 py-6 border-b border-slate-100/50 flex justify-between items-center">
          <div>
            <h3 className="font-manrope font-black text-lg text-slate-900 uppercase tracking-tight">Grover MPIN Attack Telemetry</h3>
            <p className="text-xs text-slate-500 mt-1">Controlled demo attack outcomes, including blocked attempts after QuantZen protection.</p>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest text-orange-600 bg-orange-50 rounded-full px-3 py-1">Demo Only</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 p-6 border-b border-slate-100/50">
          <SecurityMetric label="Total Attacks" value={groverTotal} />
          <SecurityMetric label="Customer IDs Attacked" value={groverUniqueCustomers} />
          <SecurityMetric label="Blocked" value={groverBlocked} tone="blocked" />
          <SecurityMetric label="Successful Guesses" value={groverSuccess} tone="success" />
          <SecurityMetric label="Block Rate" value={`${groverBlockRate}%`} />
        </div>
        <div className="divide-y divide-slate-100/50">
          {groverEvents.length === 0 ? (
            <div className="px-8 py-8 text-sm text-slate-500">No Grover MPIN demo events recorded yet.</div>
          ) : (
            groverEvents.map((event) => (
              <div key={event.id} className="px-8 py-5 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto] gap-4 items-center hover:bg-slate-50/50 transition-all">
                <div>
                  <div className="font-mono font-bold text-slate-900">{event.customerId}</div>
                  <p className="text-xs text-slate-500">Source IP: {event.sourceIp || "unknown"}</p>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Reason</div>
                  <div className="text-xs font-bold text-slate-700">{event.reason}</div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Guessed MPIN</div>
                  <div className="text-xs font-bold text-slate-700">{event.guessedMpin ?? "N/A"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Recorded</div>
                  <div className="text-xs font-bold text-slate-700">{new Date(event.createdAt).toLocaleString()}</div>
                </div>
                <span className={event.status === "blocked" ? "badge-blocked" : "badge-success"}>{event.status.toUpperCase()}</span>
              </div>
            ))
          )}
        </div>
      </section>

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

function SecurityMetric({ label, value, tone }: { label: string; value: number | string; tone?: "blocked" | "success" }) {
  const valueClass = tone === "blocked" ? "text-rose-600" : tone === "success" ? "text-emerald-600" : "text-slate-900";
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-5 py-4">
      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</div>
      <div className={`mt-2 text-2xl font-black font-manrope ${valueClass}`}>{value}</div>
    </div>
  );
}
