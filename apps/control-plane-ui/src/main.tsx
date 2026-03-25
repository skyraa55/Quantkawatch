import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  fetchAuditLogs,
  fetchAuditReport,
  fetchServicePosture,
  fetchPolicyConfig,
  updatePolicyConfig,
  type AuditRecord,
  type PolicyConfig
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
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const [audit, report, policyData, postureData] = await Promise.all([
        fetchAuditLogs(),
        fetchAuditReport(),
        fetchPolicyConfig(),
        fetchServicePosture()
      ]);
      setLogs(audit.logs);
      setStats(audit.stats);
      setSecurityEvents(report.securityEvents);
      setChannelBreakdown(report.byChannel ?? {});
      setChannelFailures(report.failuresByChannel ?? {});
      setChannelStepUp(report.stepUpByChannel ?? {});
      setPolicy(policyData);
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
    <main className="app-shell">
      <header className="control-header">
        <div>
          <h1>QuantZen Control Plane</h1>
          <p>Transaction integrity monitoring and policy controls.</p>
        </div>
        <Nav tab={tab} setTab={setTab} />
      </header>
      {error && <p>{error}</p>}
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
          onSave={async (nextPolicy) => {
            const updated = await updatePolicyConfig(nextPolicy);
            setPolicy(updated);
          }}
        />
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
