import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion } from "framer-motion";
import quantkawachMark from "./assets/quantkawach-mark.svg";
import {
  fetchAuditLogs,
  fetchAuditReport,
  fetchServicePosture,
  fetchPolicyConfig,
  fetchPolicyDiagnostics,
  fetchPolicyHistory,
  rollbackPolicyConfig,
  updatePolicyConfig,
  type AuditRecord,
  type PolicyConfig,
  type PolicyHistoryEvent
} from "./api/client";
import { CapabilitiesPage } from "./pages/capabilities";
import { Nav, type Tab } from "./components/nav";
import { Dashboard } from "./pages/dashboard";
import { KeysPage } from "./pages/keys";
import { PolicyEditor } from "./pages/policy-editor";
import { SecurityEvents } from "./pages/security-events";
import { ServicesPage } from "./pages/services";
import { TransactionMonitor } from "./pages/transaction-monitor";
import { IdentitiesPage } from "./pages/identities";
import { DevicesPage } from "./pages/devices";
import { SessionsPage } from "./pages/sessions";
import { StepUpTokensPage } from "./pages/stepup-tokens";
import "./styles/main.css";

function App() {
  const [controlUserId, setControlUserId] = useState(() => {
    if (typeof window === "undefined") {
      return "CUS-001";
    }
    return localStorage.getItem("qz_cp_user_id") ?? "CUS-001";
  });
  const [tab, setTab] = useState<Tab>("dashboard");
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [stats, setStats] = useState({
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
  });
  const [securityEvents, setSecurityEvents] = useState<Record<string, number>>({});
  const [channelBreakdown, setChannelBreakdown] = useState<Record<string, number>>({});
  const [channelFailures, setChannelFailures] = useState<Record<string, number>>({});
  const [channelStepUp, setChannelStepUp] = useState<Record<string, number>>({});
  const [policyMode, setPolicyMode] = useState<"strict" | "standard">("standard");
  const [posture, setPosture] = useState({
    total: 0,
    enforce: 0,
    monitor: 0,
    disabled: 0,
    pqc_enforced: 0,
    user_bound_required: 0,
    step_up_enabled: 0,
    by_channel: {}
  });
  const [policy, setPolicy] = useState<PolicyConfig | null>(null);
  const [policyHistory, setPolicyHistory] = useState<PolicyHistoryEvent[]>([]);
  const [policyDiagnostics, setPolicyDiagnostics] = useState<{
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  }>({
    missing_policy_ids: [],
    mismatched_policy_channels: [],
    missing_controls: []
  });
  const [error, setError] = useState("");
  const tabLabel: Record<Tab, string> = {
    dashboard: "Dashboard",
    monitor: "Transactions",
    events: "Security Events",
    services: "Services",
    keys: "Keys",
    capabilities: "Crypto Capabilities",
    identities: "Identities",
    devices: "Devices",
    sessions: "Sessions",
    stepup: "Step-Up Tokens",
    policy: "Policy Editor"
  };

  async function refresh() {
    try {
      const [audit, report, policyData, postureData, policyHistoryData, policyDiagnosticsData] = await Promise.all([
        fetchAuditLogs(),
        fetchAuditReport(),
        fetchPolicyConfig(),
        fetchServicePosture(),
        fetchPolicyHistory(),
        fetchPolicyDiagnostics()
      ]);
      setLogs(audit.logs);
      setStats(audit.stats);
      setSecurityEvents(report.securityEvents);
      setChannelBreakdown(report.byChannel ?? {});
      setChannelFailures(report.failuresByChannel ?? {});
      setChannelStepUp(report.stepUpByChannel ?? {});
      setPolicy(policyData);
      setPolicyHistory(policyHistoryData.history ?? []);
      setPolicyDiagnostics(policyDiagnosticsData);
      setPolicyMode(policyData.signature_required_for_all_transactions ? "strict" : "standard");
      setPosture(postureData);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load control plane data");
    }
  }

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="cp-shell">
      <header className="cp-topbar">
        <div className="brand-block brand-with-logo">
          <img src={quantkawachMark} alt="QuantKawach logo" className="brand-logo" />
          <div>
            <h1>QuantKawach</h1>
            <p>Post Quantum Cryptography Channel</p>
          </div>
        </div>
        <div className="topbar-center">
          <small>Banking / {tabLabel[tab]}</small>
        </div>
        <div className="topbar-right">
          <span className="env-pill">ENV: LOCAL</span>
          <span className="env-pill">MODE: {policyMode.toUpperCase()}</span>
          <input
            className="profile-chip"
            value={controlUserId}
            onChange={(event) => {
              setControlUserId(event.target.value);
              if (typeof window !== "undefined") {
                localStorage.setItem("qz_cp_user_id", event.target.value);
              }
            }}
          />
        </div>
      </header>
      <section className="cp-workspace">
        <Nav tab={tab} setTab={setTab} />
        <div className="cp-content">
          {error && <p>{error}</p>}
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="page-container"
            >
              {tab === "dashboard" && (
                <Dashboard
                  stats={stats}
                  policyMode={policyMode}
                  posture={posture}
                  channelBreakdown={channelBreakdown}
                  failuresByChannel={channelFailures}
                  stepUpByChannel={channelStepUp}
                />
              )}
              {tab === "monitor" && <TransactionMonitor logs={logs} />}
              {tab === "events" && <SecurityEvents events={securityEvents} />}
              {tab === "services" && <ServicesPage />}
              {tab === "keys" && <KeysPage />}
              {tab === "capabilities" && <CapabilitiesPage />}
              {tab === "identities" && <IdentitiesPage />}
              {tab === "devices" && <DevicesPage />}
              {tab === "sessions" && <SessionsPage />}
              {tab === "stepup" && <StepUpTokensPage />}
              {tab === "policy" && (
                <PolicyEditor
                  policy={policy}
                  diagnostics={policyDiagnostics}
                  history={policyHistory}
                  onSave={async (nextPolicy) => {
                    const updated = await updatePolicyConfig(nextPolicy);
                    setPolicy(updated);
                    const [historyData, diagnosticsData] = await Promise.all([fetchPolicyHistory(), fetchPolicyDiagnostics()]);
                    setPolicyHistory(historyData.history ?? []);
                    setPolicyDiagnostics(diagnosticsData);
                  }}
                  onRollback={async (historyId) => {
                    const rolledBack = await rollbackPolicyConfig(historyId);
                    setPolicy(rolledBack);
                    const [historyData, diagnosticsData] = await Promise.all([fetchPolicyHistory(), fetchPolicyDiagnostics()]);
                    setPolicyHistory(historyData.history ?? []);
                    setPolicyDiagnostics(diagnosticsData);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
