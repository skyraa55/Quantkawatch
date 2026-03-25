import { randomUUID } from "node:crypto";
import type { SignatureProvider, SignatureVerifier } from "./signature-service";
import type { StepUpTokenRecord } from "../types/step-up";

export type StepUpIssueInput = {
  user_id: string;
  transaction_binding_hash: string;
  profile: string;
  service_id?: string;
  purpose?: string;
  ttl_seconds?: number;
};

export type StepUpValidationResult = {
  valid: boolean;
  reason:
    | "step_up_valid"
    | "step_up_missing"
    | "step_up_invalid_format"
    | "step_up_proof_invalid"
    | "step_up_not_found"
    | "step_up_expired"
    | "step_up_inactive"
    | "step_up_user_mismatch"
    | "step_up_binding_mismatch"
    | "step_up_profile_mismatch"
    | "step_up_service_mismatch";
  token?: StepUpTokenRecord;
};

export class StepUpTokenService {
  private readonly tokensByToken = new Map<string, StepUpTokenRecord>();

  constructor(
    private readonly signatureProvider: SignatureProvider,
    private readonly signatureVerifier: SignatureVerifier
  ) {}

  issue(input: StepUpIssueInput): StepUpTokenRecord {
    const ttl = Math.max(30, input.ttl_seconds ?? 300);
    const now = Date.now();
    const issued_at = new Date(now).toISOString();
    const expires_at = new Date(now + ttl * 1000).toISOString();
    const token_id = `sup-${randomUUID()}`;
    const tokenPayload = {
      token_id,
      user_id: input.user_id,
      transaction_binding_hash: input.transaction_binding_hash,
      profile: input.profile,
      service_id: input.service_id,
      issued_at,
      expires_at,
      purpose: input.purpose ?? "transaction_step_up"
    };

    const signed = this.signatureProvider.signCanonical(JSON.stringify(tokenPayload), "rsa");
    const token = `stepupv1.${Buffer.from(JSON.stringify(tokenPayload)).toString("base64url")}.${signed.signature}`;

    const record: StepUpTokenRecord = {
      token_id,
      token,
      user_id: input.user_id,
      transaction_binding_hash: input.transaction_binding_hash,
      profile: input.profile,
      service_id: input.service_id,
      purpose: input.purpose ?? "transaction_step_up",
      status: "active",
      issued_at,
      expires_at,
      proof: {
        type: "local-demo-rsa-sha256",
        signature: signed.signature,
        note: "Local-demo step-up proof. Not OTP/biometric and not hardware attestation."
      }
    };

    this.tokensByToken.set(token, record);
    return record;
  }

  list(): StepUpTokenRecord[] {
    return [...this.tokensByToken.values()].sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at));
  }

  validate(input: {
    token?: string;
    user_id?: string;
    transaction_binding_hash?: string;
    profile?: string;
    service_id?: string;
    consume?: boolean;
  }): StepUpValidationResult {
    if (!input.token) {
      return { valid: false, reason: "step_up_missing" };
    }

    const parsed = parseToken(input.token);
    if (!parsed) {
      return { valid: false, reason: "step_up_invalid_format" };
    }

    const proofVerification = this.signatureVerifier.verify(parsed.payloadRaw, parsed.signature, "rsa");
    if (!proofVerification.valid) {
      return { valid: false, reason: "step_up_proof_invalid" };
    }

    const found = this.tokensByToken.get(input.token);
    if (!found) {
      return { valid: false, reason: "step_up_not_found" };
    }

    if (Date.now() > Date.parse(found.expires_at)) {
      found.status = "expired";
      return { valid: false, reason: "step_up_expired", token: found };
    }

    if (found.status !== "active") {
      return { valid: false, reason: "step_up_inactive", token: found };
    }

    if (input.user_id && found.user_id !== input.user_id) {
      return { valid: false, reason: "step_up_user_mismatch", token: found };
    }

    if (input.transaction_binding_hash && found.transaction_binding_hash !== input.transaction_binding_hash) {
      return { valid: false, reason: "step_up_binding_mismatch", token: found };
    }

    if (input.profile && found.profile !== input.profile) {
      return { valid: false, reason: "step_up_profile_mismatch", token: found };
    }

    if (input.service_id && found.service_id && found.service_id !== input.service_id) {
      return { valid: false, reason: "step_up_service_mismatch", token: found };
    }

    if (input.consume) {
      found.status = "used";
      found.used_at = new Date().toISOString();
    }

    return { valid: true, reason: "step_up_valid", token: found };
  }
}

function parseToken(token: string): { payloadRaw: string; signature: string } | undefined {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "stepupv1") {
    return undefined;
  }
  try {
    const payloadRaw = Buffer.from(parts[1], "base64url").toString("utf-8");
    if (!payloadRaw || !parts[2]) {
      return undefined;
    }
    return {
      payloadRaw,
      signature: parts[2]
    };
  } catch {
    return undefined;
  }
}
