import type { AuditRecord, AuthorizationReceipt } from "../types/transaction";

type Props = {
  detail: AuditRecord | null;
  receipt: AuthorizationReceipt | null;
};

export function AuthorizationPanel({ detail, receipt }: Props) {
  if (!detail) {
    return (
      <section className="panel">
        <h3>Security Details</h3>
        <p>No authorization metadata available yet.</p>
      </section>
    );
  }

  const policyPassed = detail.policy_result?.allowed ?? detail.decision === "allow";

  return (
    <section className="panel">
      <h3>Security Details</h3>
      <div className="kv-grid">
        <span>Algorithm</span><span>{detail.algorithm_used || "unknown"}</span>
        <span>PQC Verified</span><span>{detail.pqc_verified ? "Yes" : "No"}</span>
        <span>Replay</span><span>{detail.replay_detected ? "Yes" : "No"}</span>
        <span>User ID</span><span>{detail.user_id ?? "-"}</span>
        <span>Session ID</span><span>{detail.session_id ?? "-"}</span>
        <span>Device ID</span><span>{detail.device_id ?? "-"}</span>
        <span>TPM Key ID</span><span>{detail.metadata?.tpm_key_id ?? receipt?.tpm_key_id ?? "-"}</span>
        <span>TPM Attestation</span><span>{detail.metadata?.tpm_attestation ?? receipt?.tpm_attestation ?? "-"}</span>
        <span>Authorization</span><span>{detail.authorization_passed ? "Passed" : "Failed"}</span>
        <span>Authorization Reason</span><span>{detail.authorization_reason ?? "-"}</span>
        <span>Identity Validation</span><span>{detail.metadata?.identity_validation_reason ?? "-"}</span>
        <span>Session Validation</span><span>{detail.metadata?.session_validation_reason ?? "-"}</span>
        <span>Device Validation</span><span>{detail.metadata?.device_validation_reason ?? "-"}</span>
        <span>Step-Up Validation</span><span>{detail.metadata?.step_up_binding_result ?? "-"}</span>
        <span>Attempted Algorithm</span><span>{detail.attempted_algorithm ?? "-"}</span>
        <span>Required Policy Algorithms</span><span>{(detail.required_algorithm_policy ?? []).join(", ") || "-"}</span>
        <span>Downgrade Attempt</span><span>{detail.downgrade_attempt ? "Yes" : "No"}</span>
        <span>Lifecycle</span><span>{detail.lifecycle_state ?? "-"}</span>
        <span>Policy</span><span>{policyPassed ? "Passed" : "Failed"}</span>
        <span>Enforcement Mode</span><span>{detail.enforcement_mode ?? "unknown"}</span>
        <span>Decision</span><span>{detail.decision}</span>
      </div>
      {receipt ? (
        <>
          <h4>Authorization Receipt</h4>
          <pre>{JSON.stringify(receipt, null, 2)}</pre>
        </>
      ) : null}
    </section>
  );
}
