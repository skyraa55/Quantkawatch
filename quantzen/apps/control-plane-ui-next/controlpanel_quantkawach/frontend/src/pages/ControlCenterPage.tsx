import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchAuditLogs, fetchAuditReport, fetchPolicyConfig, fetchServicePosture, type AuditRecord } from "../api/controlPlane";

type Stats = {
  total: number;
  blocked: number;
  replays: number;
  protectedTransactions: number;
  attacksBlocked: number;
  protectedPercentage: number;
  authorized: number;
  authorizationBlocked: number;
  stepUpRequiredEvents: number;
  downgradeAttemptsBlocked: number;
  identityBindingFailures: number;
  stepUpFailures: number;
};

type Posture = {
  total: number;
  enforce: number;
  monitor: number;
  disabled: number;
  pqc_enforced: number;
  user_bound_required: number;
  step_up_enabled: number;
  by_channel: Record<string, number>;
};

const EMPTY_STATS: Stats = {
  total: 0,
  blocked: 0,
  replays: 0,
  protectedTransactions: 0,
  attacksBlocked: 0,
  protectedPercentage: 0,
  authorized: 0,
  authorizationBlocked: 0,
  stepUpRequiredEvents: 0,
  downgradeAttemptsBlocked: 0,
  identityBindingFailures: 0,
  stepUpFailures: 0
};

const EMPTY_POSTURE: Posture = {
  total: 0,
  enforce: 0,
  monitor: 0,
  disabled: 0,
  pqc_enforced: 0,
  user_bound_required: 0,
  step_up_enabled: 0,
  by_channel: {}
};

function shortTime(iso: string) {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export default function ControlCenterPage() {
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [posture, setPosture] = useState<Posture>(EMPTY_POSTURE);
  const [policyMode, setPolicyMode] = useState("standard");
  const [events, setEvents] = useState<Array<[string, number]>>([]);
  const [channelRows, setChannelRows] = useState<Array<{ channel: string; txns: number; failures: number; stepUp: number }>>([]);
  const [recentLogs, setRecentLogs] = useState<AuditRecord[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("-");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [audit, report, cfg, postureData] = await Promise.all([
        fetchAuditLogs(),
        fetchAuditReport(),
        fetchPolicyConfig(),
        fetchServicePosture()
      ]);
      setStats(audit.stats);
      setPosture(postureData);
      setPolicyMode(cfg.signature_required_for_all_transactions ? "strict" : "standard");
      setEvents(Object.entries(report.securityEvents ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 6));
      const channels = Object.keys(report.byChannel ?? {}).sort();
      setChannelRows(
        channels.map((channel) => ({
          channel,
          txns: report.byChannel[channel] ?? 0,
          failures: report.failuresByChannel?.[channel] ?? 0,
          stepUp: report.stepUpByChannel?.[channel] ?? 0
        }))
      );
      setRecentLogs(audit.logs.slice(0, 8));
      setLastUpdated(new Date().toLocaleTimeString());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load control center data");
    }
  }

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, []);

  const trend = useMemo(() => {
    const buckets = new Map<string, number>();
    recentLogs.forEach((item) => {
      const key = shortTime(item.received_at);
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    });
    return Array.from(buckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([time, txns]) => ({ time, txns }));
  }, [recentLogs]);

  return (
    <div className="pb-16 w-full">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight font-manrope text-slate-900">Control Center</h1>
          <p className="text-slate-500 text-sm mt-1">Live telemetry from QuantKawach middleware.</p>
        </div>
        <div className="text-slate-400 text-xs font-medium">Last update: {lastUpdated}</div>
      </div>

      {error ? <p className="text-sm text-red-600 mb-6">{error}</p> : null}

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard label="Total Transactions" value={stats.total.toLocaleString()} />
        <StatCard label="Blocked Requests" value={stats.blocked.toLocaleString()} />
        <StatCard label="Protected Rate" value={`${stats.protectedPercentage}%`} />
        <StatCard label="Policy Mode" value={policyMode.toUpperCase()} />
      </section>

      <section className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden mb-10 p-6">
        <h2 className="text-lg font-bold font-manrope text-slate-900 mb-6">Vault Telemetry</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <Metric label="Authorized Txns" value={stats.authorized} />
          <Metric label="Auth Blocks" value={stats.authorizationBlocked} />
          <Metric label="Replay Attempts" value={stats.replays} />
          <Metric label="Step-Up Events" value={stats.stepUpRequiredEvents} />
          <Metric label="Step-Up Failures" value={stats.stepUpFailures} />
          <Metric label="Downgrade Attempts" value={stats.downgradeAttemptsBlocked} />
          <Metric label="Identity Failures" value={stats.identityBindingFailures} />
          <Metric label="Protected Services" value={posture.enforce} />
          <Metric label="Monitor Services" value={posture.monitor} />
          <Metric label="PQC Enforced Services" value={posture.pqc_enforced} />
        </div>
      </section>

      <section className="grid grid-cols-12 gap-6 mb-10">
        <div className="col-span-12 lg:col-span-7 bg-white rounded-xl shadow-card p-6 border border-outline-variant/10">
          <h2 className="text-lg font-bold font-manrope text-slate-900 mb-1">Transaction Trend</h2>
          <p className="text-xs text-slate-400 mb-4">Recent request cadence</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="txnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#004ac6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#004ac6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="txns" stroke="#004ac6" strokeWidth={2.5} fill="url(#txnGrad)" dot={{ fill: "#004ac6", r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="col-span-12 lg:col-span-5 bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
          <div className="p-6 border-b border-slate-100 bg-slate-50/50">
            <h2 className="text-lg font-bold font-manrope text-slate-900 mb-1">Channel Breakdown</h2>
            <p className="text-xs text-slate-400">Transactions, failures, step-up triggers</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/30 border-b border-slate-100">
                  {["Channel", "Transactions", "Failures", "Step-Up"].map((h) => (
                    <th key={h} className="px-5 py-3 font-inter text-[10px] tracking-widest uppercase text-slate-400 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {channelRows.length === 0 ? (
                  <tr>
                    <td className="px-5 py-4 text-sm text-slate-500" colSpan={4}>
                      No channel activity yet.
                    </td>
                  </tr>
                ) : (
                  channelRows.map((row) => (
                    <tr key={row.channel}>
                      <td className="px-5 py-4 text-xs font-mono font-bold">{row.channel}</td>
                      <td className="px-5 py-4 text-sm">{row.txns}</td>
                      <td className="px-5 py-4 text-sm">{row.failures}</td>
                      <td className="px-5 py-4 text-sm">{row.stepUp}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden mb-10">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-lg font-bold font-manrope text-slate-900">Top Security Events</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {events.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No security events yet.</p>
          ) : (
            events.map(([name, count]) => (
              <div key={name} className="px-6 py-4 flex items-center justify-between">
                <span className="text-sm text-slate-700">{name}</span>
                <span className="text-xs font-bold px-2 py-1 rounded bg-slate-100 text-slate-700">{count}</span>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="bg-white rounded-xl shadow-card border border-outline-variant/10 overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-lg font-bold font-manrope text-slate-900">Recent Transactions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="bg-slate-50/30 border-b border-slate-100">
                {["Transaction", "Service", "Route", "Amount", "Decision", "Time"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[10px] uppercase tracking-widest text-slate-400 font-bold text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-6 py-4 font-mono text-xs">{log.transaction_id}</td>
                  <td className="px-6 py-4 text-xs">{log.service_name ?? log.service_id ?? "-"}</td>
                  <td className="px-6 py-4 text-xs">{log.route}</td>
                  <td className="px-6 py-4 text-xs">{log.amount}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className={log.decision === "allow" ? "badge-success" : "badge-blocked"}>{log.decision}</span>
                  </td>
                  <td className="px-6 py-4 text-xs">{new Date(log.received_at).toLocaleString()}</td>
                </tr>
              ))}
              {recentLogs.length === 0 ? (
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-500" colSpan={6}>
                    No transactions available.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl shadow-card border border-outline-variant/10 p-6">
      <div className="text-[10px] tracking-widest uppercase text-slate-400 font-bold mb-2">{label}</div>
      <div className="text-3xl font-extrabold font-manrope text-slate-900">{value}</div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-l-2 border-slate-200 bg-slate-50 border-y border-r border-slate-100 rounded-r-lg p-4">
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</div>
      <div className="text-xl font-extrabold font-manrope text-slate-800">{value}</div>
    </div>
  );
}
