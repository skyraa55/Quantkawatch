import { useEffect, useState } from "react";
import type { AuditRecord } from "../types/transaction";
import { fetchAuditLogs, fetchAuditReport, fetchTransactionDetail } from "../services/transactionService";

export function TransactionsPage() {
  const [rows, setRows] = useState<AuditRecord[]>([]);
  const [summary, setSummary] = useState<{ total: number; blocked: number; replays: number; authorized: number } | null>(null);
  const [selected, setSelected] = useState<AuditRecord | null>(null);
  const [channelFilter, setChannelFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [logs, report] = await Promise.all([fetchAuditLogs(), fetchAuditReport()]);
      if (!logs.ok) {
        setError(`Failed to load logs: HTTP ${logs.status}`);
        return;
      }
      setRows(logs.body.logs);
      if (report.ok) {
        setSummary({
          total: report.body.summary.total,
          blocked: report.body.summary.blocked,
          replays: report.body.summary.replays,
          authorized: report.body.summary.authorized
        });
      }
    }

    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load transactions"));
  }, []);

  async function openDetail(id: string) {
    const detail = await fetchTransactionDetail(id);
    if (detail.ok) {
      setSelected(detail.body);
    }
  }

  const channels = Array.from(new Set(rows.map((row) => row.channel).filter(Boolean))).sort();
  const services = Array.from(new Set(rows.map((row) => row.service_id).filter(Boolean))).sort();
  const filteredRows = rows.filter((row) => {
    if (channelFilter !== "all" && row.channel !== channelFilter) {
      return false;
    }
    if (serviceFilter !== "all" && row.service_id !== serviceFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="page-grid">
      <section className="panel">
        <h2>Transaction History</h2>
        {summary ? (
          <p>
            Total: {summary.total} | Authorized: {summary.authorized} | Blocked: {summary.blocked} | Replays: {summary.replays}
          </p>
        ) : null}
        <div className="row">
          <label>
            Channel
            <select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>
              <option value="all">all</option>
              {channels.map((channel) => (
                <option key={channel} value={channel}>{channel}</option>
              ))}
            </select>
          </label>
          <label>
            Service
            <select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)}>
              <option value="all">all</option>
              {services.map((service) => (
                <option key={service} value={service}>{service}</option>
              ))}
            </select>
          </label>
        </div>
        {error ? <p className="error">{error}</p> : null}
        <table>
          <thead>
            <tr>
              <th>Transaction</th>
              <th>Decision</th>
              <th>Algorithm</th>
              <th>Reason</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => (
              <tr key={row.id} onClick={() => openDetail(row.id)}>
                <td>{row.transaction_id}</td>
                <td>{row.decision}</td>
                <td>{row.algorithm_used}</td>
                <td>{row.rejection_reason ?? row.reason}</td>
                <td>{row.created_at ?? row.received_at ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel">
        <h3>Transaction Detail</h3>
        {!selected ? <p>Select a transaction row to inspect full metadata.</p> : null}
        {selected ? (
          <div className="kv-grid">
            <span>Transaction ID</span><span>{selected.transaction_id}</span>
            <span>Decision</span><span>{selected.decision}</span>
            <span>Profile</span><span>{selected.profile}</span>
            <span>Algorithm</span><span>{selected.algorithm_used}</span>
            <span>Enforcement</span><span>{selected.enforcement_mode ?? "unknown"}</span>
            <span>PQC Required</span><span>{selected.pqc_required ? "Yes" : "No"}</span>
            <span>PQC Verified</span><span>{selected.pqc_verified ? "Yes" : "No"}</span>
            <span>Replay</span><span>{selected.replay_detected ? "Yes" : "No"}</span>
            <span>Rejection</span><span>{selected.rejection_reason ?? "-"}</span>
            <span>User ID</span><span>{selected.user_id ?? "-"}</span>
            <span>Session ID</span><span>{selected.session_id ?? "-"}</span>
            <span>Device ID</span><span>{selected.device_id ?? "-"}</span>
            <span>Authorization</span><span>{selected.authorization_passed ? "Passed" : "Failed"}</span>
            <span>Authorization Reason</span><span>{selected.authorization_reason ?? "-"}</span>
            <span>Lifecycle</span><span>{selected.lifecycle_state ?? "-"}</span>
            <span>Receipt ID</span><span>{selected.receipt_id ?? "-"}</span>
            <span>Policy Result</span><span>{selected.policy_result?.reason ?? "-"}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
