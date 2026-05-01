import type { AuditRecord } from "../types/transaction";

export function SuccessCard({ detail }: { detail: AuditRecord | null }) {
  if (!detail || !detail.authorization_passed) {
    return null;
  }

  return (
    <section className="panel success">
      <h3>Transaction Authorized by QuantZen</h3>
      <div className="checklist">
        <div>{detail.identity_binding_passed ? "YES" : "NO"} identity bound</div>
        <div>{detail.session_binding_passed ? "YES" : "NO"} session bound</div>
        <div>{detail.device_binding_passed ? "YES" : "NO"} device bound</div>
        <div>{detail.step_up_passed ? "YES" : "NO"} step-up valid</div>
        <div>{detail.pqc_verified ? "YES" : "NO"} PQC verified</div>
      </div>
    </section>
  );
}
