import { createHash, randomUUID } from "node:crypto";
import type { SignatureProvider } from "./signature-service";
import type { AuditRecord, LifecycleState } from "../types/audit";
import type { AuthorizationReceipt } from "../types/receipt";

export class AuthorizationReceiptService {
  private readonly receiptsByTransactionId = new Map<string, AuthorizationReceipt>();

  constructor(private readonly signatureProvider: SignatureProvider) {}

  issueFromAudit(record: AuditRecord, lifecycleState: LifecycleState): AuthorizationReceipt {
    const existing = this.receiptsByTransactionId.get(record.transaction_id);
    if (existing) {
      return existing;
    }
    const payloadHash = record.metadata.canonical_hash ?? createHash("sha256").update(JSON.stringify(record.transaction_payload)).digest("hex");
    const receiptCore = {
      receipt_id: `qzr-${randomUUID()}`,
      transaction_id: record.transaction_id,
      profile: record.profile,
      service_id: record.service_id,
      service_name: record.service_name,
      user_id: record.user_id,
      session_id: record.session_id,
      device_id: record.device_id,
      channel: record.channel,
      amount: record.amount,
      business_summary: {
        beneficiary: record.beneficiary,
        account: record.account,
        payee_account: asString(record.transaction_payload.payee_account),
        currency: asString(record.transaction_payload.currency)
      },
      payload_hash: payloadHash,
      algorithm_used: record.algorithm_used,
      key_metadata: record.metadata.key_metadata ?? [],
      pqc_verified: record.pqc_verified,
      enforcement_mode: record.enforcement_mode,
      authorization_result: record.authorization_passed ? "passed" : "failed",
      identity_bound: record.identity_binding_passed,
      session_bound: record.session_binding_passed,
      device_bound: record.device_binding_passed,
      identity_summary: {
        resolved: Boolean(record.metadata.identity_resolved),
        user_key_id: record.metadata.identity_user_key_id,
        validation_result: record.metadata.identity_validation_reason ?? "unknown"
      },
      session_binding_summary: {
        valid: Boolean(record.metadata.session_valid),
        binding_result: record.metadata.session_binding_result ?? "unknown",
        session_context_hash:
          typeof record.transaction_payload.session_context_hash === "string"
            ? record.transaction_payload.session_context_hash
            : undefined
      },
      device_binding_summary: {
        valid: Boolean(record.metadata.device_valid),
        binding_result: record.metadata.device_binding_result ?? "unknown",
        trust_level:
          typeof record.transaction_payload.device_trust_level === "string"
            ? record.transaction_payload.device_trust_level
            : undefined,
        device_key_id:
          typeof record.transaction_payload.device_key_id === "string" ? record.transaction_payload.device_key_id : undefined
      },
      tpm_key_id: record.metadata.tpm_key_id,
      tpm_attestation: record.metadata.tpm_attestation,
      step_up_valid: record.step_up_passed,
      step_up_summary: {
        required: Boolean(record.metadata.step_up_required),
        present: Boolean(record.metadata.step_up_present ?? record.metadata.step_up_token_present),
        valid: Boolean(record.metadata.step_up_valid ?? record.step_up_passed),
        binding_result: record.metadata.step_up_binding_result ?? record.metadata.step_up_validation_reason ?? "unknown",
        token_id: asString(record.transaction_payload.step_up_token)
      },
      authorization_policy_version: record.policy_mode,
      attempted_algorithm: record.attempted_algorithm,
      effective_algorithm: record.algorithm_used,
      downgrade_attempt: record.downgrade_attempt,
      authorization_sub_results: {
        integrity_passed: record.integrity_passed,
        authorization_passed: record.authorization_passed,
        identity_binding_passed: record.identity_binding_passed,
        session_binding_passed: record.session_binding_passed,
        device_binding_passed: record.device_binding_passed,
        step_up_passed: record.step_up_passed,
        pqc_verified: record.pqc_verified,
        downgrade_attempt: record.downgrade_attempt
      },
      issued_at: new Date().toISOString(),
      lifecycle_state: lifecycleState
    } satisfies Omit<AuthorizationReceipt, "proof">;

    const proofPayload = JSON.stringify(receiptCore);
    let proof: AuthorizationReceipt["proof"];
    try {
      const signed = this.signatureProvider.signCanonical(proofPayload, "rsa");
      proof = {
        type: "local-demo-rsa-sha256",
        signature: signed.signature,
        key_id: String(signed.keyMetadata[0]?.key_id ?? "qz-rsa-local"),
        note: "Local-demo receipt proof; not HSM-backed legal non-repudiation."
      };
    } catch {
      proof = {
        type: "none",
        note: "Receipt proof signing unavailable in current runtime"
      };
    }

    const receipt: AuthorizationReceipt = {
      ...receiptCore,
      proof
    };

    this.receiptsByTransactionId.set(receipt.transaction_id, receipt);
    return receipt;
  }

  getByTransactionId(transactionId: string): AuthorizationReceipt | undefined {
    return this.receiptsByTransactionId.get(transactionId);
  }
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  return undefined;
}
