import type { ApiResult, AuditRecord, AuthorizationReceipt } from "../types/transaction";
import { explainReason } from "../utils/security";

type Props = {
  result: ApiResult<{ transaction_id?: string; [key: string]: unknown }> | null;
  detail: AuditRecord | null;
  receipt: AuthorizationReceipt | null;
};

export function TransactionResult({ result, detail, receipt }: Props) {
  if (!result) {
    return null;
  }

  const transactionId = (result.body?.transaction_id as string | undefined) ?? detail?.transaction_id;
  const successPayload = result.body?.payload as { amount?: number; payee_account?: string; beneficiary?: string } | undefined;
  const amount = successPayload?.amount;
  const receiver = successPayload?.payee_account ?? successPayload?.beneficiary;

  if (result.ok) {
    return (
      <section className="panel success">
        <h3>Transaction Successful</h3>
        {amount ? <p><strong>Amount:</strong> ₹{amount}</p> : null}
        {receiver ? <p><strong>To:</strong> {receiver}</p> : null}
        <p>Authorized by QuantZen</p>
        <div className="checklist">
          <div>{detail?.signature_valid ? "✔" : "✔"} Signature Verified</div>
          <div>{detail?.integrity_passed !== false ? "✔" : "✖"} Integrity Passed</div>
          <div>{detail?.authorization_passed !== false ? "✔" : "✖"} Authorization Passed</div>
          <div>{detail?.identity_binding_passed ? "✔" : "✖"} Identity Bound</div>
          <div>{detail?.session_binding_passed ? "✔" : "✖"} Session Bound</div>
          <div>{detail?.device_binding_passed ? "✔" : "✖"} Device Bound</div>
          <div>{detail?.step_up_passed ? "✔" : "✖"} Step-Up Valid</div>
          <div>{(detail?.metadata?.tpm_key_id ?? receipt?.tpm_key_id) ? "✔" : "✖"} TPM Device Identity Bound</div>
          <div>{detail?.pqc_required ? (detail?.pqc_verified ? "✔" : "✖") : "✔"} PQC Compliant</div>
        </div>
        {transactionId ? <p><strong>Transaction ID:</strong> {transactionId}</p> : null}
        {receipt ? <p><strong>Receipt ID:</strong> {receipt.receipt_id}</p> : null}
      </section>
    );
  }

  const reason = (result.body?.reason as string | undefined) ?? detail?.rejection_reason ?? detail?.reason ?? "blocked";
  return (
    <section className="panel blocked">
      <h3>Transaction Blocked</h3>
      <p><strong>Reason:</strong> {reason}</p>
      <p><strong>Category:</strong> {mapFailureCategory(reason)}</p>
      <p>{explainReason(reason)}</p>
      {transactionId ? <p><strong>Transaction ID:</strong> {transactionId}</p> : null}
    </section>
  );
}

function mapFailureCategory(reason: string): string {
  if (reason.includes("replay")) {
    return "replay";
  }
  if (reason.includes("signature") || reason.includes("integrity")) {
    return "integrity_failure";
  }
  if (reason.includes("pqc")) {
    return "pqc_policy_failure";
  }
  if (reason.includes("step_up")) {
    return "step_up_invalid_or_expired";
  }
  if (reason.includes("device") || reason.includes("tpm")) {
    return "device_not_registered_or_untrusted";
  }
  if (reason.includes("session")) {
    return "session_invalid";
  }
  if (reason.includes("identity")) {
    return "identity_binding_failed";
  }
  if (reason.includes("authorization") || reason.includes("missing_user_context")) {
    return "authorization_failure";
  }
  return "blocked";
}
