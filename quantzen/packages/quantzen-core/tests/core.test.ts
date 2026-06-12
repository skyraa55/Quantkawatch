import { describe, expect, it } from "vitest";
import {
  HmacSha256Signer,
  HmacSha256Verifier,
  assertValidPolicyConfig,
  canonicalizeNetbankingTransfer,
  canonicalizePayload,
  defaultPolicyConfig,
  evaluatePolicy
} from "../src/index";

describe("canonicalization", () => {
  it("serializes deterministically", () => {
    const one = canonicalizePayload({
      amount: 1200,
      beneficiary: "alice",
      account: "IN123",
      timestamp: 1710000000000,
      nonce: "nonce-1"
    });
    const two = canonicalizePayload({
      beneficiary: "alice",
      amount: 1200,
      account: "IN123",
      nonce: "nonce-1",
      timestamp: 1710000000000
    });

    expect(one).toBe(two);
    expect(one).toContain('"amount":1200');
  });

  it("includes user/session/device authorization context in canonical payload", () => {
    const canonical = canonicalizePayload({
      amount: 900,
      beneficiary: "alice",
      account: "IN123",
      timestamp: 1710000000000,
      nonce: "nonce-ctx-1",
      user_id: "user-1",
      session_id: "sess-1",
      device_id: "device-1",
      channel: "netbanking",
      step_up_token: "stepup:token-12345678"
    });

    expect(canonical).toContain('"user_id":"user-1"');
    expect(canonical).toContain('"session_id":"sess-1"');
    expect(canonical).toContain('"device_id":"device-1"');
    expect(canonical).toContain('"step_up_token":"stepup:token-12345678"');
  });
});

describe("netbanking canonicalization", () => {
  it("serializes transfer profile deterministically", () => {
    const one = canonicalizeNetbankingTransfer({
      amount: 2200,
      currency: "INR",
      payer_account: "PA-1",
      payee_account: "PB-2",
      beneficiary_id: "BEN-12",
      channel: "netbanking",
      transaction_type: "NEFT",
      customer_id: "CUST-100",
      session_id: "SESS-1",
      timestamp: 1710000000000,
      nonce: "nonce-1"
    });
    const two = canonicalizeNetbankingTransfer({
      session_id: "SESS-1",
      customer_id: "CUST-100",
      transaction_type: "NEFT",
      channel: "netbanking",
      beneficiary_id: "BEN-12",
      payee_account: "PB-2",
      payer_account: "PA-1",
      currency: "INR",
      amount: 2200,
      timestamp: 1710000000000,
      nonce: "nonce-1"
    });

    expect(one).toBe(two);
    expect(one).toContain('"currency":"INR"');
  });
});

describe("signature verification", () => {
  it("verifies valid signatures and rejects tampered payloads", () => {
    const signer = new HmacSha256Signer("secret-key");
    const verifier = new HmacSha256Verifier("secret-key");

    const payload = canonicalizePayload({
      amount: 500,
      beneficiary: "bob",
      account: "ACCT-1",
      timestamp: 1710000000000,
      nonce: "abc"
    });

    const signature = signer.sign(payload);
    expect(verifier.verify(payload, signature).valid).toBe(true);

    const tampered = payload.replace("500", "700");
    expect(verifier.verify(tampered, signature).valid).toBe(false);
  });
});

describe("policy evaluation", () => {
  it("requires signature for high-value amount", () => {
    const result = evaluatePolicy(defaultPolicyConfig, {
      amount: 600000,
      hasSignature: false
    });

    expect(result.allowed).toBe(false);
    expect(result.signatureRequired).toBe(true);
  });

  it("enforces strict signature mode for all transactions", () => {
    const result = evaluatePolicy(
      {
        ...defaultPolicyConfig,
        signature_required_for_all_transactions: true
      },
      {
        amount: 100,
        hasSignature: false
      }
    );

    expect(result.allowed).toBe(false);
    expect(result.reason).toBe("signature_required");
  });

  it("accepts extended policy controls schema", () => {
    const parsed = assertValidPolicyConfig({
      version: "2.0.0",
      signature_required_for_all_transactions: false,
      controls: {
        channel: "upi",
        required_profile: "upi-payment-v1",
        enforcement_mode: "enforce",
        allowed_algorithms: ["hmac-sha256", "ml-dsa", "hybrid"],
        require_pqc: false,
        require_signed_request: true,
        require_user_context: true,
        require_session_context: true,
        require_device_context: true,
        require_step_up_for_amount_over: 5000
      },
      rules: []
    });

    expect(parsed.controls?.channel).toBe("upi");
    expect(parsed.controls?.allowed_algorithms?.includes("ml-dsa")).toBe(true);
  });
});
