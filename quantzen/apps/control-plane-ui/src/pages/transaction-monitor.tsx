import { useMemo, useState } from "react";
import { fetchTransactionDetail, type AuditRecord } from "../api/client";
import { Badge, DrawerPanel } from "../components/ui";

export function TransactionMonitor({ logs }: { logs: AuditRecord[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<(AuditRecord & { correlated_security_events: Array<{ id: string; transaction_id: string; reason: string; received_at: string }> }) | null>(null);
  const [channelFilter, setChannelFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const selected = useMemo(() => logs.find((item) => item.id === selectedId) ?? null, [logs, selectedId]);
  const channels = useMemo(() => Array.from(new Set(logs.map((entry) => entry.channel).filter(Boolean))).sort(), [logs]);
  const services = useMemo(() => Array.from(new Set(logs.map((entry) => entry.service_id).filter(Boolean))).sort(), [logs]);
  const filteredLogs = useMemo(
    () =>
      logs.filter((entry) => {
        if (channelFilter !== "all" && entry.channel !== channelFilter) {
          return false;
        }
        if (serviceFilter !== "all" && entry.service_id !== serviceFilter) {
          return false;
        }
        return true;
      }),
    [logs, channelFilter, serviceFilter]
  );

  async function openDetail(id: string) {
    setSelectedId(id);
    const data = await fetchTransactionDetail(id).catch(() => null);
    setDetail(data);
  }

  return (
    <section>
      <div className="row">
        <label>
          Channel
          <select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>
            <option value="all">all</option>
            {channels.map((channel) => (
              <option key={channel} value={channel}>
                {channel}
              </option>
            ))}
          </select>
        </label>
        <label>
          Service
          <select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)}>
            <option value="all">all</option>
            {services.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
        </label>
      </div>
      <table>
        <thead>
          <tr>
            <th>Transaction ID</th>
            <th>User</th>
            <th>Session</th>
            <th>Device</th>
            <th>Channel</th>
            <th>Amount</th>
            <th>Algorithm</th>
            <th>Decision</th>
            <th>Replay</th>
            <th>Policy</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {filteredLogs.map((log) => (
            <tr key={log.id} onClick={() => void openDetail(log.id)}>
              <td>{log.transaction_id}</td>
              <td>{log.user_id ?? "-"}</td>
              <td>{log.session_id ?? "-"}</td>
              <td>{log.device_id ?? "-"}</td>
              <td>{log.channel ?? "-"}</td>
              <td>{log.amount}</td>
              <td>{log.algorithm_used}</td>
              <td>
                <Badge tone={log.decision === "allow" ? "ok" : "danger"}>{log.decision}</Badge>
              </td>
              <td>
                <Badge tone={log.replay_detected ? "danger" : "ok"}>{log.replay_detected ? "yes" : "no"}</Badge>
              </td>
              <td>{log.policy_result.reason}</td>
              <td>{new Date(log.received_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <DrawerPanel open={Boolean(selected && detail)} title="Transaction Detail" onClose={() => { setSelectedId(null); setDetail(null); }}>
        {selected && detail ? (
          <article className="detail">
          <h3>Transaction Detail</h3>
          <p><strong>Transaction ID:</strong> {detail.transaction_id}</p>
          <p><strong>User ID:</strong> {detail.user_id ?? "-"}</p>
          <p><strong>Session ID:</strong> {detail.session_id ?? "-"}</p>
          <p><strong>Device ID:</strong> {detail.device_id ?? "-"}</p>
          <p><strong>Channel:</strong> {detail.channel ?? "-"}</p>
          <p><strong>Profile:</strong> {detail.profile}</p>
          <p><strong>Route:</strong> {detail.route}</p>
          <p><strong>Service:</strong> {detail.service_name ?? detail.service_id ?? "n/a"}</p>
          <p><strong>Algorithm:</strong> {detail.algorithm_used}</p>
          <p><strong>Attempted Algorithm:</strong> {detail.attempted_algorithm ?? "-"}</p>
          <p><strong>Required Algorithm Policy:</strong> {(detail.required_algorithm_policy ?? []).join(", ") || "-"}</p>
          <p><strong>Downgrade Attempt:</strong> {detail.downgrade_attempt ? "yes" : "no"}</p>
          <p><strong>PQC Policy Evasion:</strong> {detail.pqc_policy_evasion_attempt ? "yes" : "no"}</p>
          <p><strong>Enforcement Mode:</strong> {detail.enforcement_mode}</p>
          <p><strong>Would Block:</strong> {detail.would_block ? "yes" : "no"}</p>
          <p><strong>PQC Required:</strong> {detail.pqc_required ? "yes" : "no"}</p>
          <p><strong>PQC Verified:</strong> {detail.pqc_verified ? "yes" : "no"}</p>
          <p><strong>Integrity Passed:</strong> {detail.integrity_passed ? "yes" : "no"}</p>
          <p><strong>Authorization Passed:</strong> {detail.authorization_passed ? "yes" : "no"}</p>
          <p><strong>Authorization Reason:</strong> {detail.authorization_reason ?? "-"}</p>
          <p><strong>Identity Binding:</strong> {detail.identity_binding_passed ? "passed" : "failed"}</p>
          <p><strong>Session Binding:</strong> {detail.session_binding_passed ? "passed" : "failed"}</p>
          <p><strong>Device Binding:</strong> {detail.device_binding_passed ? "passed" : "failed"}</p>
          <p><strong>Step-Up Binding:</strong> {detail.step_up_passed ? "passed" : "failed"}</p>
          <p><strong>Identity Validation Reason:</strong> {detail.metadata?.identity_validation_reason ?? "-"}</p>
          <p><strong>Session Validation Reason:</strong> {detail.metadata?.session_validation_reason ?? "-"}</p>
          <p><strong>Device Validation Reason:</strong> {detail.metadata?.device_validation_reason ?? "-"}</p>
          <p><strong>Step-Up Validation Reason:</strong> {detail.metadata?.step_up_binding_result ?? "-"}</p>
          <p><strong>TPM Key ID:</strong> {detail.metadata?.tpm_key_id ?? "-"}</p>
          <p><strong>TPM Attestation:</strong> {detail.metadata?.tpm_attestation ?? "-"}</p>
          <p><strong>Lifecycle State:</strong> {detail.lifecycle_state ?? "-"}</p>
          <p><strong>Lifecycle History:</strong></p>
          <pre>{JSON.stringify(detail.lifecycle_history ?? [], null, 2)}</pre>
          <p><strong>Receipt ID:</strong> {detail.receipt_id ?? "-"}</p>
          <p><strong>Receipt:</strong></p>
          <pre>{JSON.stringify((detail as AuditRecord & { receipt?: unknown }).receipt ?? {}, null, 2)}</pre>
          <p><strong>Key Metadata:</strong></p>
          <pre>{JSON.stringify(detail.metadata.key_metadata ?? [], null, 2)}</pre>
          <p><strong>Hybrid Component Checks:</strong></p>
          <pre>{JSON.stringify(detail.metadata.hybrid_components ?? {}, null, 2)}</pre>
          <p><strong>Verification:</strong> {detail.signature_valid ? "valid" : "invalid"}</p>
          <p><strong>Policy Reason:</strong> {detail.policy_result.reason}</p>
          <p><strong>Replay:</strong> {detail.replay_detected ? "detected" : "clean"}</p>
          <p><strong>Timestamp Delta:</strong> {detail.timestamp_delta_ms ?? "n/a"}</p>
          <p><strong>Decision:</strong> {detail.decision}</p>
          <p><strong>Rejection Reason:</strong> {detail.reason}</p>
          <p><strong>Business Payload:</strong></p>
          <pre>{JSON.stringify(detail.transaction_payload, null, 2)}</pre>
          <p><strong>Correlated Security Events:</strong></p>
          <pre>{JSON.stringify(detail.correlated_security_events, null, 2)}</pre>
          </article>
        ) : null}
      </DrawerPanel>
    </section>
  );
}
