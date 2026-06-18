import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  disableMpinProtectionPolicy,
  enableMpinProtectionPolicy,
  fetchAuditLogs,
  fetchAuditReport,
  fetchMpinProtectionPolicy,
  fetchPolicyConfig,
  fetchRecentSecurityEvents,
  fetchServicePosture,
  type AuditRecord,
  type DemoAttackSecurityEvent,
  type MpinProtectionPolicy
} from "../api/controlPlane";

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

/*
  ─── HeaderDecoration ───────────────────────────────────────────────────────
  Depicts: Gateway → QuantKawach middleware layer (shield + lock) → Backend API
  Symbolic elements:
    • Three labelled nodes: GATEWAY, KAWACH, BANKING API
    • Flowing dashed-line data packets between nodes (animated)
    • Central shield with a lock keyhole — the control layer
    • Cryptographic hash snippets floating above the flow
    • Tick-badge on shield = verified/integrity
    • Replay-block X on a returning arrow = replay protection
  ─────────────────────────────────────────────────────────────────────────── */
function HeaderDecoration() {
  return (
    <svg
      viewBox="0 0 500 130"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        height: "100%",
        width: "500px",
        opacity: 0.22,
        pointerEvents: "none"
      }}
      aria-hidden="true"
    >
      <defs>
        {/* animated dash for data flow left→right */}
        <style>{`
          .pkt-lr { stroke-dasharray: 6 10; animation: flowLR 2.2s linear infinite; }
          .pkt-rl { stroke-dasharray: 4 12; animation: flowRL 3s linear infinite; }
          @keyframes flowLR { to { stroke-dashoffset: -48; } }
          @keyframes flowRL { to { stroke-dashoffset: 48; } }
        `}</style>
      </defs>

      {/* ── Node: GATEWAY (left) ── */}
      <rect x="18" y="44" width="72" height="42" rx="8" fill="none" stroke="#fff" strokeWidth="1.4" />
      {/* gateway signal bars */}
      <rect x="30" y="72" width="5" height="8" rx="1" fill="#fff" />
      <rect x="39" y="66" width="5" height="14" rx="1" fill="#fff" />
      <rect x="48" y="60" width="5" height="20" rx="1" fill="#fff" />
      <rect x="57" y="54" width="5" height="26" rx="1" fill="#fff" />
      <text x="54" y="98" fontFamily="monospace" fontSize="8" fill="#fff" textAnchor="middle">GATEWAY</text>

      {/* ── flow line GATEWAY → SHIELD ── */}
      <line x1="90" y1="65" x2="178" y2="65" stroke="#fff" strokeWidth="1.2" className="pkt-lr" />
      {/* packet dot 1 */}
      <circle cx="120" cy="65" r="3" fill="#fff" opacity="0.7" />
      {/* hash label above flow */}
      <text x="106" y="56" fontFamily="monospace" fontSize="7.5" fill="#fff">0xA4F…</text>

      {/* ── Node: KAWACH shield (centre) ── */}
      {/* shield body */}
      <path
        d="M 215 30 L 245 30 L 252 40 L 252 72 C 252 88 230 98 230 98 C 230 98 208 88 208 72 L 208 40 Z"
        fill="none" stroke="#fff" strokeWidth="1.8"
      />
      {/* lock body */}
      <rect x="222" y="60" width="16" height="12" rx="3" fill="none" stroke="#fff" strokeWidth="1.3" />
      {/* lock shackle */}
      <path d="M 225 60 L 225 55 Q 230 50 235 55 L 235 60" fill="none" stroke="#fff" strokeWidth="1.3" />
      {/* keyhole */}
      <circle cx="230" cy="65" r="2" fill="#fff" />
      <rect x="229" y="66" width="2" height="4" fill="#fff" />
      {/* verified tick badge top-right of shield */}
      <circle cx="250" cy="32" r="8" fill="#fff" opacity="0.15" stroke="#fff" strokeWidth="1" />
      <polyline points="245,32 248,36 256,28" fill="none" stroke="#fff" strokeWidth="1.4" />

      {/* ── flow line SHIELD → BANKING API ── */}
      <line x1="252" y1="65" x2="338" y2="65" stroke="#fff" strokeWidth="1.2" className="pkt-lr" />
      <circle cx="295" cy="65" r="3" fill="#fff" opacity="0.7" />
      <text x="280" y="56" fontFamily="monospace" fontSize="7.5" fill="#fff">✓ signed</text>

      {/* ── replay-block arrow (return path, blocked) ── */}
      <path
        d="M 330 85 Q 295 105 230 105 Q 165 105 130 85"
        fill="none" stroke="#fff" strokeWidth="1" strokeDasharray="5 7" className="pkt-rl"
      />
      {/* X block on replay arrow */}
      <circle cx="230" cy="105" r="9" fill="none" stroke="#fff" strokeWidth="1.1" />
      <line x1="225" y1="100" x2="235" y2="110" stroke="#fff" strokeWidth="1.2" />
      <line x1="235" y1="100" x2="225" y2="110" stroke="#fff" strokeWidth="1.2" />
      <text x="230" y="120" fontFamily="monospace" fontSize="7" fill="#fff" textAnchor="middle">REPLAY BLOCKED</text>

      {/* ── Node: BANKING API (right) ── */}
      <rect x="338" y="44" width="80" height="42" rx="8" fill="none" stroke="#fff" strokeWidth="1.4" />
      {/* server stack lines */}
      <line x1="350" y1="56" x2="406" y2="56" stroke="#fff" strokeWidth="1" />
      <line x1="350" y1="65" x2="406" y2="65" stroke="#fff" strokeWidth="1" />
      <line x1="350" y1="74" x2="406" y2="74" stroke="#fff" strokeWidth="1" />
      <circle cx="403" cy="56" r="2" fill="#fff" />
      <circle cx="403" cy="65" r="2" fill="#fff" />
      <circle cx="403" cy="74" r="2" fill="#fff" />
      <text x="378" y="98" fontFamily="monospace" fontSize="8" fill="#fff" textAnchor="middle">BANKING API</text>

      {/* audit trail tick marks bottom-left */}
      <text x="18" y="116" fontFamily="monospace" fontSize="7" fill="#fff">AUDIT</text>
      <line x1="46" y1="112" x2="100" y2="112" stroke="#fff" strokeWidth="0.8" strokeDasharray="3 4" />
      <text x="102" y="116" fontFamily="monospace" fontSize="7" fill="#fff">TXN#1042</text>
    </svg>
  );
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
  const [mpinPolicy, setMpinPolicy] = useState<MpinProtectionPolicy | null>(null);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [recentSecurityEvents, setRecentSecurityEvents] = useState<DemoAttackSecurityEvent[]>([]);

  async function load() {
    try {
      const [audit, report, cfg, postureData, mpinPolicyData, recentEvents] = await Promise.all([
        fetchAuditLogs(),
        fetchAuditReport(),
        fetchPolicyConfig(),
        fetchServicePosture(),
        fetchMpinProtectionPolicy(),
        fetchRecentSecurityEvents(8)
      ]);
      setStats(audit.stats);
      setPosture(postureData);
      setPolicyMode(cfg.signature_required_for_all_transactions ? "strict" : "standard");
      const baseEvents = Object.entries(report.securityEvents ?? {});
      const groverEvents = (recentEvents.events ?? []).reduce<Record<string, number>>((acc, event) => {
        const key = event.status === "blocked" ? `grover_blocked: ${event.reason}` : "grover_success: vulnerable_mpin_matched";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});
      const merged = [...baseEvents, ...Object.entries(groverEvents)];
      const mergedCounts = merged.reduce<Record<string, number>>((acc, [k, v]) => {
        acc[k] = (acc[k] ?? 0) + v;
        return acc;
      }, {});
      setEvents(Object.entries(mergedCounts).sort((a, b) => b[1] - a[1]).slice(0, 8));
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
      setMpinPolicy(mpinPolicyData.policy);
      setRecentSecurityEvents(recentEvents.events ?? []);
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

  const groverAnalytics = useMemo(() => {
    const total = recentSecurityEvents.length;
    const uniqueCustomers = new Set(recentSecurityEvents.map((event) => event.customerId)).size;
    const blocked = recentSecurityEvents.filter((event) => event.status === "blocked").length;
    const success = recentSecurityEvents.filter((event) => event.status === "success").length;
    const blockRate = total === 0 ? 0 : Number(((blocked / total) * 100).toFixed(1));
    return { total, uniqueCustomers, blocked, success, blockRate };
  }, [recentSecurityEvents]);

  async function toggleMpinProtection(nextEnabled: boolean) {
    try {
      setPolicyBusy(true);
      const response = nextEnabled ? await enableMpinProtectionPolicy() : await disableMpinProtectionPolicy();
      setMpinPolicy(response.policy);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle MPIN protection policy");
    } finally {
      setPolicyBusy(false);
    }
  }

  return (
    <div className="pb-16 w-full" style={{ background: "#F7F6F3", minHeight: "100vh" }}>

      {/* ── HEADER ── */}
      <div
        className="mb-8 px-8 py-8 relative overflow-hidden"
        style={{
          background: "linear-gradient(130deg, #E8521A 0%, #F47A2B 55%, #F9A84D 100%)",
          borderRadius: "0 0 32px 32px",
          boxShadow: "0 8px 40px rgba(232,82,26,0.22)"
        }}
      >
        <HeaderDecoration />
        <div style={{ position: "relative", zIndex: 1 }}>
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold mb-4"
            style={{ background: "rgba(255,255,255,0.2)", color: "#fff", letterSpacing: "0.1em" }}
          >
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
            QuantKawach Middleware
          </div>
          <h1
            className="text-4xl font-extrabold font-manrope text-white mb-1"
            style={{ letterSpacing: "-1px", lineHeight: 1.1 }}
          >
            Control Center
          </h1>
          <p style={{ color: "rgba(255,255,255,0.82)", fontSize: 14 }}>
            Live telemetry from QuantKawach middleware.
          </p>
        </div>
        <div
          className="absolute bottom-5 right-8 text-xs font-medium"
          style={{ color: "rgba(255,255,255,0.65)", zIndex: 1 }}
        >
          Last update: {lastUpdated}
        </div>
      </div>

      <div className="px-8">
        {error ? (
          <div
            className="text-sm mb-6 px-4 py-3 rounded-2xl font-medium"
            style={{ background: "#fff1f0", color: "#c0392b", border: "1px solid #fecaca" }}
          >
            {error}
          </div>
        ) : null}

        {/* ── Top Stat Cards (bold colored like Sticky reference) ── */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <HeroCard label="Total Transactions" value={stats.total.toLocaleString()} bg="#E8521A" sub="All time requests" />
          <HeroCard label="Blocked Requests" value={stats.blocked.toLocaleString()} bg="#2563EB" sub="Security enforced" />
          <HeroCard label="Protected Rate" value={`${stats.protectedPercentage}%`} bg="#16A34A" sub="Coverage ratio" />
          <HeroCard label="Policy Mode" value={policyMode.toUpperCase()} bg="#7C3AED" sub="Active enforcement" />
        </section>

        {/* ── Vault Telemetry ── */}
        <SectionCard title="Vault Telemetry" subtitle="Core transaction metrics from the vault layer" badge="Live">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 p-7">
            <MetricTile label="Authorized Txns" value={stats.authorized} bg="#f0fdf4" labelColor="#15803d" numColor="#166534" />
            <MetricTile label="Auth Blocks" value={stats.authorizationBlocked} bg="#fef2f2" labelColor="#dc2626" numColor="#991b1b" />
            <MetricTile label="Replay Attempts" value={stats.replays} bg="#fffbeb" labelColor="#d97706" numColor="#92400e" />
            <MetricTile label="Step-Up Events" value={stats.stepUpRequiredEvents} bg="#eff6ff" labelColor="#2563eb" numColor="#1e40af" />
            <MetricTile label="Step-Up Failures" value={stats.stepUpFailures} bg="#fef2f2" labelColor="#dc2626" numColor="#991b1b" />
            <MetricTile label="Downgrade Attempts" value={stats.downgradeAttemptsBlocked} bg="#fff7ed" labelColor="#ea580c" numColor="#9a3412" />
            <MetricTile label="Identity Failures" value={stats.identityBindingFailures} bg="#fdf4ff" labelColor="#a21caf" numColor="#6b21a8" />
            <MetricTile label="Protected Services" value={posture.enforce} bg="#f0fdf4" labelColor="#15803d" numColor="#166534" />
            <MetricTile label="Monitor Services" value={posture.monitor} bg="#eff6ff" labelColor="#2563eb" numColor="#1e40af" />
            <MetricTile label="PQC Enforced" value={posture.pqc_enforced} bg="#fdf4ff" labelColor="#a21caf" numColor="#6b21a8" />
          </div>
        </SectionCard>

        {/* ── MPIN Protection ── */}
        <SectionCard
          title="QuantZen MPIN Protection"
          subtitle="When enabled, vulnerable MPINs are reset-required. Grover demo attack gets blocked for protected customers."
          headerRight={
            <button
              onClick={() => void toggleMpinProtection(!(mpinPolicy?.enabled ?? false))}
              disabled={policyBusy}
              className="px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex-shrink-0"
              style={
                mpinPolicy?.enabled
                  ? { background: "#dcfce7", color: "#15803d", border: "1px solid #bbf7d0" }
                  : {
                      background: "linear-gradient(135deg, #E8521A, #F47A2B)",
                      color: "#fff",
                      boxShadow: "0 4px 14px rgba(232,82,26,0.3)",
                      border: "none"
                    }
              }
            >
              {policyBusy ? "Updating..." : mpinPolicy?.enabled ? "Enabled" : "Enable Protection"}
            </button>
          }
        >
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-7 py-6">
            <MetricTile label="Vulnerable" value={mpinPolicy?.stats.vulnerable ?? 0} bg="#fef2f2" labelColor="#dc2626" numColor="#991b1b" />
            <MetricTile label="Reset Required" value={mpinPolicy?.stats.resetRequired ?? 0} bg="#fffbeb" labelColor="#d97706" numColor="#92400e" />
            <MetricTile label="Protected" value={mpinPolicy?.stats.protected ?? 0} bg="#f0fdf4" labelColor="#15803d" numColor="#166534" />
            <MetricTile label="Policy Version" value={mpinPolicy?.version ?? 0} bg="#eff6ff" labelColor="#2563eb" numColor="#1e40af" />
            <div
              className="rounded-2xl p-4 flex flex-col justify-between"
              style={{
                background: mpinPolicy?.enabled ? "#f0fdf4" : "#fff7ed",
                border: `1px solid ${mpinPolicy?.enabled ? "#bbf7d0" : "#fed7aa"}`
              }}
            >
              <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#94a3b8" }}>
                Status
              </div>
              <div
                className="text-2xl font-extrabold font-manrope"
                style={{ color: mpinPolicy?.enabled ? "#15803d" : "#E8521A" }}
              >
                {mpinPolicy?.enabled ? "ENABLED" : "DISABLED"}
              </div>
            </div>
          </div>
          <p className="px-7 pb-5 text-xs" style={{ color: "#94a3b8" }}>
            Activated at: {mpinPolicy?.activatedAt ? new Date(mpinPolicy.activatedAt).toLocaleString() : "-"}
          </p>
        </SectionCard>

        {/* ── Chart + Channel Breakdown ── */}
        <section className="grid grid-cols-12 gap-6 mb-8">
          <div
            className="col-span-12 lg:col-span-7 rounded-2xl p-7"
            style={{ background: "#fff", boxShadow: "0 1px 16px rgba(0,0,0,0.06)", border: "1px solid #ede8e2" }}
          >
            <h2 className="text-base font-bold font-manrope text-slate-900 mb-0.5">Transaction Trend</h2>
            <p className="text-xs mb-5" style={{ color: "#94a3b8" }}>Recent request cadence</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="txnGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E8521A" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#E8521A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3ece6" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 14,
                      border: "1px solid #ede8e2",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
                      fontSize: 12
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="txns"
                    stroke="#E8521A"
                    strokeWidth={2.5}
                    fill="url(#txnGrad)"
                    dot={{ fill: "#E8521A", r: 3.5, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div
            className="col-span-12 lg:col-span-5 rounded-2xl overflow-hidden"
            style={{ background: "#fff", boxShadow: "0 1px 16px rgba(0,0,0,0.06)", border: "1px solid #ede8e2" }}
          >
            <div className="px-6 py-5" style={{ borderBottom: "1px solid #f3ece6" }}>
              <h2 className="text-base font-bold font-manrope text-slate-900">Channel Breakdown</h2>
              <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>Transactions, failures, step-up triggers</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr style={{ background: "#faf8f6", borderBottom: "1px solid #f3ece6" }}>
                    {["Channel", "Transactions", "Failures", "Step-Up"].map((h) => (
                      <th
                        key={h}
                        className="px-5 py-3 text-[10px] tracking-widest uppercase font-bold"
                        style={{ color: "#b0a49a" }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {channelRows.length === 0 ? (
                    <tr>
                      <td className="px-5 py-5 text-sm" style={{ color: "#94a3b8" }} colSpan={4}>
                        No channel activity yet.
                      </td>
                    </tr>
                  ) : (
                    channelRows.map((row, i) => (
                      <tr
                        key={row.channel}
                        style={{
                          borderBottom: i < channelRows.length - 1 ? "1px solid #faf6f3" : "none",
                          background: i % 2 === 0 ? "#fff" : "#fdf9f7"
                        }}
                      >
                        <td className="px-5 py-4 text-xs font-mono font-bold" style={{ color: "#E8521A" }}>
                          {row.channel}
                        </td>
                        <td className="px-5 py-4 text-sm font-semibold text-slate-700">{row.txns}</td>
                        <td className="px-5 py-4 text-sm">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                            style={
                              row.failures > 0
                                ? { background: "#fef2f2", color: "#dc2626" }
                                : { background: "#f0fdf4", color: "#15803d" }
                            }
                          >
                            {row.failures}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-600">{row.stepUp}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Grover Attack Analytics ── */}
        <SectionCard title="Grover Attack Analytics" subtitle="Demo attack telemetry for customer MPIN search attempts.">
          <div
            className="grid grid-cols-1 md:grid-cols-5 gap-4 px-7 py-6"
            style={{ borderBottom: "1px solid #f3ece6" }}
          >
            <MetricTile label="Total Grover Attacks" value={groverAnalytics.total} bg="#fffbeb" labelColor="#d97706" numColor="#92400e" />
            <MetricTile label="Unique Customer IDs" value={groverAnalytics.uniqueCustomers} bg="#eff6ff" labelColor="#2563eb" numColor="#1e40af" />
            <MetricTile label="Blocked Attacks" value={groverAnalytics.blocked} bg="#fef2f2" labelColor="#dc2626" numColor="#991b1b" />
            <MetricTile label="Successful Guesses" value={groverAnalytics.success} bg="#fff7ed" labelColor="#ea580c" numColor="#9a3412" />
            <div
              className="rounded-2xl p-4"
              style={{ background: "#fff7ed", border: "1px solid #fed7aa" }}
            >
              <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#94a3b8" }}>Block Rate</div>
              <div className="text-2xl font-extrabold font-manrope" style={{ color: "#E8521A" }}>
                {groverAnalytics.blockRate}%
              </div>
            </div>
          </div>
          <div className="px-7 py-6">
            <h3 className="text-sm font-bold text-slate-800 mb-4">Recent Grover Security Events</h3>
            {recentSecurityEvents.length === 0 ? (
              <p className="text-xs" style={{ color: "#94a3b8" }}>No Grover demo events yet.</p>
            ) : (
              <div className="space-y-2">
                {recentSecurityEvents.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-2xl px-4 py-3 text-xs flex flex-col gap-1"
                    style={{
                      background: event.status === "blocked" ? "#fff8f5" : "#f0fdf4",
                      border: `1px solid ${event.status === "blocked" ? "#fed7aa" : "#bbf7d0"}`
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-700">{event.customerId}</span>
                      <span
                        className="px-3 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide"
                        style={
                          event.status === "blocked"
                            ? { background: "#fee2e2", color: "#dc2626" }
                            : { background: "#dcfce7", color: "#15803d" }
                        }
                      >
                        {event.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-slate-600">Reason: {event.reason}</div>
                    <div className="text-slate-500">Source IP: {event.sourceIp || "unknown"}</div>
                    <div style={{ color: "#94a3b8" }}>Time: {new Date(event.createdAt).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        {/* ── Top Security Events ── */}
        <SectionCard title="Top Security Events" subtitle="">
          <div>
            {events.length === 0 ? (
              <p className="px-7 py-6 text-sm" style={{ color: "#94a3b8" }}>No security events yet.</p>
            ) : (
              events.map(([name, count], i) => {
                const max = events[0][1];
                const pct = max === 0 ? 0 : Math.round((count / max) * 100);
                return (
                  <div
                    key={name}
                    className="px-7 py-4 flex items-center justify-between gap-4"
                    style={{ borderBottom: i < events.length - 1 ? "1px solid #faf6f3" : "none" }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-slate-700 mb-2 truncate">{name}</div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f3ece6" }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            background: "linear-gradient(90deg, #E8521A, #F9A84D)"
                          }}
                        />
                      </div>
                    </div>
                    <span
                      className="text-xs font-bold px-3 py-1 rounded-full flex-shrink-0"
                      style={{ background: "#fff4ee", color: "#E8521A", border: "1px solid #fed7aa" }}
                    >
                      {count}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </SectionCard>

        {/* ── Recent Transactions ── */}
        <SectionCard title="Recent Transactions" subtitle="">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead>
                <tr style={{ background: "#faf8f6", borderBottom: "1px solid #f3ece6" }}>
                  {["Transaction", "Service", "Route", "Amount", "Decision", "Time"].map((h) => (
                    <th
                      key={h}
                      className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold text-left"
                      style={{ color: "#b0a49a" }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((log, i) => (
                  <tr
                    key={log.id}
                    style={{
                      borderBottom: i < recentLogs.length - 1 ? "1px solid #faf6f3" : "none",
                      background: i % 2 === 0 ? "#fff" : "#fdf9f7"
                    }}
                  >
                    <td className="px-6 py-4 font-mono text-xs font-bold" style={{ color: "#E8521A" }}>
                      {log.transaction_id}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-700">{log.service_name ?? log.service_id ?? "-"}</td>
                    <td className="px-6 py-4 text-xs text-slate-600">{log.route}</td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-700">{log.amount}</td>
                    <td className="px-6 py-4 text-xs">
                      <span
                        className="px-3 py-1 rounded-full text-[10px] font-extrabold tracking-wide"
                        style={
                          log.decision === "allow"
                            ? { background: "#dcfce7", color: "#15803d" }
                            : { background: "#fee2e2", color: "#dc2626" }
                        }
                      >
                        {log.decision}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">{new Date(log.received_at).toLocaleString()}</td>
                  </tr>
                ))}
                {recentLogs.length === 0 ? (
                  <tr>
                    <td className="px-6 py-6 text-sm" style={{ color: "#94a3b8" }} colSpan={6}>
                      No transactions available.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/* ─── HeroCard: bold solid-color card like the Sticky mobile reference ─── */
function HeroCard({
  label,
  value,
  bg,
  sub
}: {
  label: string;
  value: string;
  bg: string;
  sub: string;
}) {
  return (
    <div
      className="rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden"
      style={{ background: bg, minHeight: 140 }}
    >
      {/* decorative circles */}
      <div
        style={{
          position: "absolute",
          bottom: -28,
          right: -28,
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.13)"
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 10,
          right: 10,
          width: 54,
          height: 54,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.09)"
        }}
      />
      <div
        className="text-[11px] font-bold tracking-widest uppercase"
        style={{ color: "rgba(255,255,255,0.72)" }}
      >
        {label}
      </div>
      <div>
        <div
          className="text-3xl font-extrabold font-manrope text-white mb-1"
          style={{ letterSpacing: "-1px" }}
        >
          {value}
        </div>
        <div className="text-xs" style={{ color: "rgba(255,255,255,0.62)" }}>{sub}</div>
      </div>
    </div>
  );
}

/* ─── SectionCard: white panel wrapper ─── */
function SectionCard({
  title,
  subtitle,
  badge,
  headerRight,
  children
}: {
  title: string;
  subtitle: string;
  badge?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl mb-8 overflow-hidden"
      style={{ background: "#fff", boxShadow: "0 1px 16px rgba(0,0,0,0.06)", border: "1px solid #ede8e2" }}
    >
      <div
        className="flex items-start justify-between px-7 py-5"
        style={{ borderBottom: "1px solid #f3ece6" }}
      >
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold font-manrope text-slate-900">{title}</h2>
            {badge && (
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide"
                style={{ background: "#fff4ee", color: "#E8521A", border: "1px solid #fed7aa" }}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5 max-w-lg">{subtitle}</p>}
        </div>
        {headerRight}
      </div>
      {children}
    </div>
  );
}

/* ─── MetricTile: soft colored background, no borders or left bars ─── */
function MetricTile({
  label,
  value,
  bg,
  labelColor,
  numColor
}: {
  label: string;
  value: number;
  bg: string;
  labelColor: string;
  numColor: string;
}) {
  return (
    <div className="rounded-2xl p-4" style={{ background: bg }}>
      <div
        className="text-[10px] font-bold uppercase tracking-widest mb-2"
        style={{ color: labelColor, opacity: 0.8 }}
      >
        {label}
      </div>
      <div className="text-2xl font-extrabold font-manrope" style={{ color: numColor }}>
        {value}
      </div>
    </div>
  );
}