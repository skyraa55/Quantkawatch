import { createHash, randomUUID } from "node:crypto";
import type Redis from "ioredis";
import type { SignatureProvider } from "./signature-service";
import type { AuditRecord, LifecycleState } from "../types/audit";
import type { AuthorizationReceipt } from "../types/receipt";

export class AuthorizationReceiptService {
  constructor(
    private readonly redis: Redis,
    private readonly signatureProvider: SignatureProvider,
    private readonly options: {
      keyPrefix?: string;
      ttlSeconds?: number;
    } = {}
  ) {}

  private get keyPrefix(): string {
    return this.options.keyPrefix ?? "quantzen:receipts";
  }

  private get ttlSeconds(): number {
    return this.options.ttlSeconds ?? 2592000;
  }

  private receiptKey(transactionId: string): string {
    return `${this.keyPrefix}:tx:${transactionId}`;
  }

  async issueFromAudit(record: AuditRecord, lifecycleState: LifecycleState): Promise<AuthorizationReceipt> {
    const existing = await this.getByTransactionId(record.transaction_id);
    const payloadHash = record.metadata.canonical_hash ?? createHash("sha256").update(JSON.stringify(record.transaction_payload)).digest("hex");
    const receiptCore = {
      receipt_id: existing?.receipt_id ?? `qzr-${randomUUID()}`,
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

    await this.redis.set(this.receiptKey(receipt.transaction_id), JSON.stringify(receipt), "EX", this.ttlSeconds);
    return receipt;
  }

  async getByTransactionId(transactionId: string): Promise<AuthorizationReceipt | undefined> {
    const raw = await this.redis.get(this.receiptKey(transactionId));
    if (!raw) {
      return undefined;
    }
    try {
      return JSON.parse(raw) as AuthorizationReceipt;
    } catch {
      return undefined;
    }
  }
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  return undefined;
}
