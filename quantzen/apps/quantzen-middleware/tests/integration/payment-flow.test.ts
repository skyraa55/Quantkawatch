import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, generateKeyPairSync } from "node:crypto";
import Redis from "ioredis-mock";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { canonicalizePayload, canonicalizeWithProfileContext } from "@quantzen/core";
import { buildApp } from "../../src/core/build-app";
import type { AppEnv } from "../../src/config/env";
import { createCryptoServices } from "../../src/services/signature-service";

describe("payment flow integration", () => {
  let fixtureDir = "";

  beforeEach(() => {
    fixtureDir = mkdtempSync(join(tmpdir(), "qz-phase3-"));
  });

  afterEach(() => {
    rmSync(fixtureDir, { recursive: true, force: true });
  });

  async function makeApp(envOverrides: Partial<AppEnv> = {}) {
    const policyPath = join(fixtureDir, "policies.json");
    const servicesPath = join(fixtureDir, "services.json");
    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });

    writeFileSync(
      policyPath,
      JSON.stringify(
        {
          version: "1.0.0",
          signature_required_for_all_transactions: false,
          rules: [
            {
              id: "high-value-transfer",
              description: "Require signature for high-value transfers",
              condition: { field: "amount", operator: ">", value: 500000 },
              action: { requireSignature: true }
            }
          ],
          policy_sets: {
            netbanking_strict: {
              version: "1.0.0",
              signature_required_for_all_transactions: true,
              rules: []
            }
          }
        },
        null,
        2
      )
    );

    writeFileSync(
      servicesPath,
      JSON.stringify(
        {
          services: [
            {
              service_id: "payment-service",
              service_name: "Payment Service",
              route_prefix: "/api/payment",
              environment: "local",
              protection_enabled: true,
              allowed_algorithms: ["hmac-sha256", "rsa", "hybrid"],
              required_profile: "payment-v1",
              policy_id: "default",
              hybrid_required_components: ["hmac-sha256", "rsa"],
              enforcement_mode: "enforce",
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            },
            {
              service_id: "netbanking-transfer-service",
              service_name: "Netbanking Transfer",
              route_prefix: "/api/netbanking/transfer",
              environment: "local",
              protection_enabled: true,
              allowed_algorithms: ["hmac-sha256", "rsa", "hybrid"],
              required_profile: "netbanking-transfer-v1",
              policy_id: "netbanking_strict",
              hybrid_required_components: ["hmac-sha256", "rsa"],
              enforcement_mode: "enforce",
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }
          ]
        },
        null,
        2
      )
    );

    const env: AppEnv = {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      MIDDLEWARE_PORT: 4001,
      QZ_MAX_BODY_BYTES: 1_048_576,
      QZ_REQUEST_TIMEOUT_MS: 15000,
      PAYMENT_SERVICE_URL: "http://payment-service:4010",
      QZ_UPSTREAM_TIMEOUT_MS: 5000,
      QZ_UPSTREAM_CB_FAILURE_THRESHOLD: 5,
      QZ_UPSTREAM_CB_RESET_MS: 30000,
      REDIS_URL: "redis://ignored",
      QZ_LOCAL_SIGNING_SECRET: "integration-secret",
      QZ_ADMIN_API_KEY: "admin-key",
      QZ_INTERNAL_ENFORCEMENT_TOKEN: "internal-token",
      QZ_TIMESTAMP_SKEW_MS: 5000,
      QZ_NONCE_TTL_SECONDS: 30,
      QZ_POLICY_CONFIG_PATH: policyPath,
      QZ_POLICY_HISTORY_PATH: join(fixtureDir, "policy-history.json"),
      QZ_SERVICE_REGISTRY_PATH: servicesPath,
      QZ_KEY_REGISTRY_PATH: join(fixtureDir, "key-registry.json"),
      QZ_RSA_PRIVATE_KEY_PEM: pair.privateKey,
      QZ_RSA_PUBLIC_KEY_PEM: pair.publicKey,
      QZ_ML_DSA_ENABLED: false,
      QZ_ML_DSA_SEED_B64URL: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8",
      QZ_ENVIRONMENT: "local",
      DEMO_MODE: true,
      QZ_DEMO_MODE: true,
      QZ_CORS_ALLOWED_ORIGINS: "http://localhost:5173",
      QZ_RATE_LIMIT_IP_RPS: 100,
      QZ_RATE_LIMIT_IP_BURST: 200,
      QZ_RATE_LIMIT_IDENTITY_RPS: 100,
      QZ_RATE_LIMIT_IDENTITY_BURST: 200,
      QZ_RATE_LIMIT_EXPENSIVE_RPS: 50,
      QZ_RATE_LIMIT_EXPENSIVE_BURST: 100,
      QZ_RATE_LIMIT_KEY_TTL_SECONDS: 600,
      QZ_REDIS_KEY_PREFIX: "quantzen-test",
      QZ_SESSION_TTL_SECONDS: 1800,
      QZ_STEP_UP_TOKEN_TTL_SECONDS: 300,
      QZ_AUDIT_MAX_RECORDS: 10000,
      QZ_AUDIT_TTL_SECONDS: 3600,
      QZ_CONTROL_PLANE_PROTECTION: false,
      QZ_DEMO_CUSTOMER_DB_PATH: join(fixtureDir, "demo-customers.sqlite"),
      ENABLE_WEAK_MPIN_DEMO: true,
      ENABLE_DEMO_ATTACK: false,
      ...envOverrides
    };

    const redis = new Redis();
    const crypto = await createCryptoServices({
      hmacSecret: env.QZ_LOCAL_SIGNING_SECRET,
      rsaPrivateKeyPem: env.QZ_RSA_PRIVATE_KEY_PEM,
      rsaPublicKeyPem: env.QZ_RSA_PUBLIC_KEY_PEM,
      mlDsaEnabled: false,
      environment: "local",
      mlDsaSeedB64Url: env.QZ_ML_DSA_SEED_B64URL
    });

    const app = await buildApp({
      env,
      redisClient: redis as never,
      fetchImpl: async (_url, requestInit) =>
        ({
          ok: true,
          status: 200,
          json: async () => {
            const body = requestInit?.body ? JSON.parse(String(requestInit.body)) : {};
            return {
              transaction_id: "txn-test-1",
              status: "accepted",
              payload: body
            };
          }
        }) as Response
    });

    return { app, crypto };
  }

  function paymentHeaders(
    amount: number,
    beneficiary: string,
    account: string,
    nonce: string,
    timestamp: number,
    algorithm: "hmac-sha256" | "rsa" | "hybrid",
    signCanonical: (canonical: string, alg: "hmac-sha256" | "rsa" | "hybrid") => string
  ) {
    const canonical = canonicalizePayload({ amount, beneficiary, account, nonce, timestamp });
    const signature = signCanonical(canonical, algorithm);
    return {
      "x-qz-signature": signature,
      "x-qz-timestamp": String(timestamp),
      "x-qz-nonce": nonce,
      "x-qz-alg": algorithm,
      "content-type": "application/json"
    };
  }

  function transferPayload(timestamp: number, nonce: string) {
    return {
      amount: 2500,
      currency: "INR",
      payer_account: "PAYER-001",
      payee_account: "PAYEE-998",
      beneficiary_id: "BEN-101",
      channel: "netbanking",
      transaction_type: "transfer",
      customer_id: "CUS-55",
      session_id: "SESS-991",
      timestamp,
      nonce
    };
  }

  function upiPayload(timestamp: number, nonce: string) {
    return {
      amount: 1499,
      currency: "INR",
      upi_id: "merchant@qz",
      payee_name: "Merchant Demo",
      note: "upi test",
      channel: "upi",
      customer_id: "CUS-WEB-001",
      session_id: "SESS-UPI-001",
      user_id: "CUS-WEB-001",
      device_id: "DEVICE-WEB-001",
      client_context: {
        tpm_key_id: "tpmk-demo-001",
        tpm_attestation: "local-demo-software-emulated"
      },
      timestamp,
      nonce
    };
  }

  function debitCardPayload(timestamp: number, nonce: string) {
    return {
      amount: 2200,
      currency: "INR",
      card_last4: "1111",
      card_network: "VISA",
      card_holder: "Demo User",
      expiry: "12/29",
      note: "debit test",
      channel: "card_debit",
      customer_id: "CUS-WEB-001",
      session_id: "SESS-DC-001",
      user_id: "CUS-WEB-001",
      device_id: "DEVICE-WEB-001",
      client_context: {
        tpm_key_id: "tpmk-demo-001",
        tpm_attestation: "local-demo-software-emulated"
      },
      timestamp,
      nonce
    };
  }

  it("accepts a valid signed payment using hmac", async () => {
    const { app, crypto } = await makeApp();
    const payload = { amount: 1000, beneficiary: "alice", account: "A-1" };
    const now = Date.now();
    const nonce = "nonce-valid-1";

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: paymentHeaders(
        payload.amount,
        payload.beneficiary,
        payload.account,
        nonce,
        now,
        "hmac-sha256",
        (canonical, alg) => crypto.signatureProvider.signCanonical(canonical, alg).signature
      )
    });

    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it("accepts a valid netbanking transfer using rsa", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "nb-rsa-1";
    const payload = transferPayload(now, nonce);
    const canonical = canonicalizeWithProfileContext("netbanking-transfer-v1", payload);
    const signature = crypto.signatureProvider.signCanonical(canonical, "rsa").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/netbanking/transfer",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "rsa"
      }
    });

    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it("accepts a valid payment using hybrid hmac+rsa", async () => {
    const { app, crypto } = await makeApp();
    const payload = { amount: 1300, beneficiary: "bob", account: "A-2" };
    const now = Date.now();
    const nonce = "hybrid-1";

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: paymentHeaders(
        payload.amount,
        payload.beneficiary,
        payload.account,
        nonce,
        now,
        "hybrid",
        (canonical, alg) => crypto.signatureProvider.signCanonical(canonical, alg).signature
      )
    });

    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it("accepts a valid UPI payment using hmac", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "upi-hmac-1";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "upi",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json() as { session: { session_id: string; user_id: string; device_id: string } };
    const payload = {
      ...upiPayload(now, nonce),
      session_id: session.session.session_id,
      user_id: session.session.user_id,
      device_id: session.session.device_id
    };
    const canonical = canonicalizeWithProfileContext("upi-payment-v1", payload);
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/upi/pay",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it("accepts a valid debit card payment using hmac", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "card-debit-hmac-1";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "card_debit",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json() as { session: { session_id: string; user_id: string; device_id: string } };
    const payload = {
      ...debitCardPayload(now, nonce),
      session_id: session.session.session_id,
      user_id: session.session.user_id,
      device_id: session.session.device_id
    };
    const canonical = canonicalizeWithProfileContext("card-debit-v1", payload);
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/card/debit/pay",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it("rejects tampered netbanking payload", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "nb-tampered-1";
    const original = transferPayload(now, nonce);
    const canonical = canonicalizeWithProfileContext("netbanking-transfer-v1", original);
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const tampered = { ...original, payee_account: "PAYEE-HIJACKED" };
    const res = await app.inject({
      method: "POST",
      url: "/api/netbanking/transfer",
      payload: tampered,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("invalid_signature");
    await app.close();
  });

  it("rejects replayed netbanking transfer", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "nb-replay-1";
    const payload = transferPayload(now, nonce);
    const canonical = canonicalizeWithProfileContext("netbanking-transfer-v1", payload);
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;
    const headers = {
      "content-type": "application/json",
      "x-qz-signature": signature,
      "x-qz-timestamp": String(now),
      "x-qz-nonce": nonce,
      "x-qz-alg": "hmac-sha256"
    };

    const first = await app.inject({ method: "POST", url: "/api/netbanking/transfer", payload, headers });
    const second = await app.inject({ method: "POST", url: "/api/netbanking/transfer", payload, headers });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(401);
    expect(second.json().error).toBe("replay_detected");
    await app.close();
  });

  it("rejects expired timestamps", async () => {
    const { app, crypto } = await makeApp();
    const payload = { amount: 1000, beneficiary: "alice", account: "A-1" };
    const oldTimestamp = Date.now() - 30_000;
    const nonce = "nonce-expired-1";
    const canonical = canonicalizePayload({ ...payload, timestamp: oldTimestamp, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(oldTimestamp),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("timestamp_out_of_window");
    await app.close();
  });

  it("blocks request when algorithm is not allowed by service config", async () => {
    const { app, crypto } = await makeApp();
    const services = await app.inject({ method: "GET", url: "/api/services?environment=local" });
    const paymentService = services.json().services.find((item: { service_id: string }) => item.service_id === "payment-service");

    await app.inject({
      method: "PUT",
      url: `/api/services/${paymentService.service_id}`,
      payload: { allowed_algorithms: ["rsa"] }
    });

    const payload = { amount: 1000, beneficiary: "alice", account: "A-1" };
    const now = Date.now();
    const nonce = "algo-denied-1";
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("algorithm_not_allowed_by_service");
    await app.close();
  });

  it("respects environment-scoped service config", async () => {
    const { app } = await makeApp();

    await app.inject({
      method: "POST",
      url: "/api/services",
      payload: {
        service_id: "payment-service-uat",
        service_name: "Payment Service UAT",
        route_prefix: "/api/payment",
        environment: "uat",
        protection_enabled: false,
        allowed_algorithms: ["hmac-sha256"],
        required_profile: "payment-v1",
        policy_id: "default",
        enforcement_mode: "enforce"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "1.0.0",
        signature_required_for_all_transactions: true,
        rules: []
      }
    });

    const unsigned = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: { amount: 200, beneficiary: "unsigned", account: "A-1" },
      headers: { "content-type": "application/json" }
    });

    expect(unsigned.statusCode).toBe(401);
    expect(unsigned.json().error).toBe("signature_required");
    await app.close();
  });

  it("returns transaction detail with correlated metadata", async () => {
    const { app, crypto } = await makeApp();
    const payload = { amount: 1000, beneficiary: "alice", account: "A-1" };
    const now = Date.now();
    const nonce = "detail-1";
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    const logs = await app.inject({ method: "GET", url: "/api/audit/logs" });
    const first = logs.json().logs[0];
    const detail = await app.inject({ method: "GET", url: `/api/transactions/${first.id}` });

    expect(detail.statusCode).toBe(200);
    expect(detail.json().id).toBe(first.id);
    expect(detail.json().correlated_security_events).toBeDefined();
    expect(Array.isArray(detail.json().correlated_security_events)).toBe(true);
    await app.close();
  });

  it("enforces monitor mode by allowing request but marking would_block", async () => {
    const { app } = await makeApp();

    await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "1.0.0",
        signature_required_for_all_transactions: true,
        rules: []
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        enforcement_mode: "monitor"
      }
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: { amount: 1100, beneficiary: "monitor", account: "A-7" },
      headers: { "content-type": "application/json" }
    });

    expect(res.statusCode).toBe(200);

    const logs = await app.inject({ method: "GET", url: "/api/audit/logs" });
    const first = logs.json().logs[0];
    expect(first.enforcement_mode).toBe("monitor");
    expect(first.would_block).toBe(true);
    expect(first.decision).toBe("allow");
    await app.close();
  });

  it("allows request with disabled enforcement mode", async () => {
    const { app } = await makeApp();

    await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "1.0.0",
        signature_required_for_all_transactions: true,
        rules: []
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        enforcement_mode: "disabled"
      }
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: { amount: 1100, beneficiary: "disabled", account: "A-8" },
      headers: { "content-type": "application/json" }
    });

    expect(res.statusCode).toBe(200);
    const logs = await app.inject({ method: "GET", url: "/api/audit/logs" });
    expect(logs.json().logs[0].enforcement_mode).toBe("disabled");
    await app.close();
  });

  it("blocks required hybrid when ml-dsa component is unavailable", async () => {
    const { app, crypto } = await makeApp();

    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        allowed_algorithms: ["hybrid"],
        hybrid_required_components: ["hmac-sha256", "ml-dsa"]
      }
    });

    const payload = { amount: 1700, beneficiary: "alice", account: "A-9" };
    const now = Date.now();
    const nonce = "hybrid-unavailable-1";
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const hybridHmacRsa = crypto.signatureProvider.signCanonical(canonical, "hybrid").signature;
    const hybridWithMlDsaPlaceholder = `${hybridHmacRsa};ml-dsa=placeholder-signature`;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": hybridWithMlDsaPlaceholder,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hybrid"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("required_algorithm_unavailable");
    await app.close();
  });

  it("records policy update history with hash metadata", async () => {
    const { app } = await makeApp();

    const update = await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "1.0.0",
        signature_required_for_all_transactions: true,
        rules: []
      }
    });
    expect(update.statusCode).toBe(200);

    const history = await app.inject({ method: "GET", url: "/api/policies/history" });
    expect(history.statusCode).toBe(200);
    expect(history.json().history.length).toBeGreaterThan(0);
    expect(history.json().history[0].previous_hash).toBeTruthy();
    expect(history.json().history[0].new_hash).toBeTruthy();
    expect(history.json().history[0].policy_snapshot).toBeTruthy();
    await app.close();
  });

  it("supports policy rollback from history snapshots", async () => {
    const { app } = await makeApp();

    const first = await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "2.0.0",
        signature_required_for_all_transactions: true,
        rules: [],
        controls: {
          channel: "generic",
          required_profile: "payment-v1"
        }
      }
    });
    expect(first.statusCode).toBe(200);

    const historyAfterFirst = await app.inject({ method: "GET", url: "/api/policies/history" });
    const rollbackTargetId = historyAfterFirst.json().history[0]?.id;
    expect(rollbackTargetId).toBeTruthy();

    const second = await app.inject({
      method: "PUT",
      url: "/api/policies",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        version: "2.0.1",
        signature_required_for_all_transactions: false,
        rules: []
      }
    });
    expect(second.statusCode).toBe(200);

    const rollback = await app.inject({
      method: "POST",
      url: "/api/policies/rollback",
      headers: {
        "content-type": "application/json",
        "x-qz-admin-key": "admin-key"
      },
      payload: {
        history_id: rollbackTargetId
      }
    });
    expect(rollback.statusCode).toBe(200);

    const policy = await app.inject({ method: "GET", url: "/api/policies" });
    expect(policy.json().version).toBe("2.0.0");
    expect(policy.json().signature_required_for_all_transactions).toBe(true);

    const history = await app.inject({ method: "GET", url: "/api/policies/history" });
    expect(history.json().history[0].rollback_from_id).toBe(rollbackTargetId);
    await app.close();
  });

  it("surfaces policy diagnostics for missing policy ids", async () => {
    const { app } = await makeApp();

    const updateService = await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        policy_id: "missing-policy-id"
      }
    });
    expect(updateService.statusCode).toBe(200);

    const diagnostics = await app.inject({ method: "GET", url: "/api/policies/diagnostics" });
    expect(diagnostics.statusCode).toBe(200);
    expect(diagnostics.json().missing_policy_ids).toContain("missing-policy-id");
    await app.close();
  });

  it("stores stable audit backbone fields including key metadata", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "rsa-audit-shape-1";
    const payload = transferPayload(now, nonce);
    const canonical = canonicalizeWithProfileContext("netbanking-transfer-v1", payload);
    const signature = crypto.signatureProvider.signCanonical(canonical, "rsa").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/netbanking/transfer",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "rsa"
      }
    });
    expect(res.statusCode).toBe(200);

    const logs = await app.inject({ method: "GET", url: "/api/audit/logs" });
    const first = logs.json().logs[0];
    expect(first.audit_version).toBe("2.0.0");
    expect(first.created_at).toBeTruthy();
    expect(first.event_type).toBeTruthy();
    expect(first.enforcement_mode).toBeTruthy();
    expect(Array.isArray(first.metadata.key_metadata)).toBe(true);
    expect(first.metadata.key_metadata[0].key_id).toBeTruthy();
    await app.close();
  });

  it("serves internal config snapshot for plugin sync", async () => {
    const { app } = await makeApp();
    const res = await app.inject({
      method: "GET",
      url: "/internal/config/snapshot?environment=local",
      headers: {
        "x-qz-internal-token": "internal-token"
      }
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().snapshot_version).toBe("1.0.0");
    expect(Array.isArray(res.json().services)).toBe(true);
    await app.close();
  });

  it("blocks when required user/session/device context is missing", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true
        }
      }
    });

    const now = Date.now();
    const nonce = "ctx-missing-1";
    const payload = { amount: 1400, beneficiary: "alice", account: "A-10" };
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("identity_context_missing");
    expect(res.json().reason).toBe("identity_context_missing");
    await app.close();
  });

  it("blocks high-value transfer without valid step-up token", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 1000
        }
      }
    });

    const now = Date.now();
    const nonce = "stepup-missing-1";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "netbanking",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json().session as { session_id: string; device_id: string };

    const payload = {
      amount: 2500,
      beneficiary: "alice",
      account: "A-10",
      user_id: "CUS-WEB-001",
      session_id: session.session_id,
      device_id: session.device_id,
      channel: "netbanking",
      client_context: {
        tpm_key_id: "tpmk-demo-001",
        tpm_attestation: "local-demo-software-emulated"
      }
    };
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("high_value_step_up_required");
    await app.close();
  });

  it("blocks when TPM key identity does not match registered device", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true
        }
      }
    });

    const now = Date.now();
    const nonce = "tpm-mismatch-1";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "netbanking",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json().session as { session_id: string; device_id: string };

    const payload = {
      amount: 1700,
      beneficiary: "alice",
      account: "A-12",
      user_id: "CUS-WEB-001",
      session_id: session.session_id,
      device_id: session.device_id,
      channel: "netbanking",
      client_context: {
        tpm_key_id: "tpmk-demo-wrong",
        tpm_attestation: "local-demo-software-emulated"
      }
    };
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("tpm_key_mismatch");
    await app.close();
  });

  it("allows high-value transfer with valid step-up token and issues receipt", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 1000
        }
      }
    });

    const now = Date.now();
    const nonce = "stepup-present-1";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "netbanking",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json().session as { session_id: string; device_id: string };

    const payload = {
      amount: 2500,
      beneficiary: "alice",
      account: "A-11",
      user_id: "CUS-WEB-001",
      session_id: session.session_id,
      device_id: session.device_id,
      channel: "netbanking",
      client_context: {
        tpm_key_id: "tpmk-demo-001",
        tpm_attestation: "local-demo-software-emulated"
      },
      step_up_token: ""
    };
    const canonicalWithoutStepUp = canonicalizePayload({ ...payload, timestamp: now, nonce, step_up_token: undefined });
    const issue = await app.inject({
      method: "POST",
      url: "/api/stepup/issue",
      payload: {
        user_id: payload.user_id,
        transaction_binding_hash: createHash("sha256").update(canonicalWithoutStepUp).digest("hex"),
        profile: "payment-v1",
        service_id: "payment-service",
        ttl_seconds: 300
      }
    });
    payload.step_up_token = issue.json().token.token as string;
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonce,
        "x-qz-alg": "hmac-sha256"
      }
    });

    expect(res.statusCode).toBe(200);
    const transactionId = res.json().transaction_id as string;
    const receiptRes = await app.inject({ method: "GET", url: `/api/receipts/${transactionId}` });
    expect(receiptRes.statusCode).toBe(200);
    expect(receiptRes.json().transaction_id).toBe(transactionId);
    expect(receiptRes.json().authorization_result).toBe("passed");
    expect(receiptRes.json().identity_bound).toBe(true);
    expect(receiptRes.json().session_bound).toBe(true);
    expect(receiptRes.json().device_bound).toBe(true);
    expect(receiptRes.json().step_up_valid).toBe(true);
    expect(receiptRes.json().authorization_sub_results.identity_binding_passed).toBe(true);
    expect(receiptRes.json().step_up_summary.required).toBe(true);

    const logs = await app.inject({ method: "GET", url: "/api/audit/logs" });
    expect(logs.json().logs[0].lifecycle_state).toBe("EXECUTED");
    expect(Array.isArray(logs.json().logs[0].lifecycle_history)).toBe(true);
    await app.close();
  });

  it("blocks reuse of a consumed step-up token", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 1000
        }
      }
    });

    const now = Date.now();
    const nonceA = "stepup-reuse-a";
    const nonceB = "stepup-reuse-b";
    const sessionInit = await app.inject({
      method: "POST",
      url: "/api/session/init",
      payload: {
        user_id: "CUS-WEB-001",
        channel: "netbanking",
        device_id: "DEVICE-WEB-001"
      }
    });
    const session = sessionInit.json().session as { session_id: string; device_id: string };

    const base = {
      amount: 2200,
      beneficiary: "alice",
      account: "A-11",
      user_id: "CUS-WEB-001",
      session_id: session.session_id,
      device_id: session.device_id,
      channel: "netbanking",
      client_context: {
        tpm_key_id: "tpmk-demo-001",
        tpm_attestation: "local-demo-software-emulated"
      },
      step_up_token: ""
    };
    const canonicalWithoutStepUp = canonicalizePayload({ ...base, timestamp: now, nonce: nonceA, step_up_token: undefined });
    const issue = await app.inject({
      method: "POST",
      url: "/api/stepup/issue",
      payload: {
        user_id: base.user_id,
        transaction_binding_hash: createHash("sha256").update(canonicalWithoutStepUp).digest("hex"),
        profile: "payment-v1",
        service_id: "payment-service",
        ttl_seconds: 300
      }
    });
    const token = issue.json().token.token as string;

    const firstPayload = { ...base, step_up_token: token };
    const firstCanonical = canonicalizePayload({ ...firstPayload, timestamp: now, nonce: nonceA });
    const firstSig = crypto.signatureProvider.signCanonical(firstCanonical, "hmac-sha256").signature;
    const first = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: firstPayload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": firstSig,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonceA,
        "x-qz-alg": "hmac-sha256"
      }
    });
    expect(first.statusCode).toBe(200);

    const secondPayload = { ...base, step_up_token: token };
    const secondCanonical = canonicalizePayload({ ...secondPayload, timestamp: now + 1, nonce: nonceB });
    const secondSig = crypto.signatureProvider.signCanonical(secondCanonical, "hmac-sha256").signature;
    const second = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: secondPayload,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": secondSig,
        "x-qz-timestamp": String(now + 1),
        "x-qz-nonce": nonceB,
        "x-qz-alg": "hmac-sha256"
      }
    });
    expect(second.statusCode).toBe(401);
    expect(second.json().error).toBe("high_value_step_up_required");
    expect(["step_up_inactive", "step_up_binding_mismatch"]).toContain(second.json().reason);
    await app.close();
  });

  it("blocks device not linked to user and channel not allowed for identity", async () => {
    const { app, crypto } = await makeApp();
    await app.inject({
      method: "PUT",
      url: "/api/services/payment-service",
      payload: {
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true
        }
      }
    });

    const now = Date.now();
    const nonceA = "binding-user-device-1";
    const payloadA = {
      amount: 1200,
      beneficiary: "alice",
      account: "A-13",
      user_id: "CUS-WEB-001",
      session_id: "sess-mismatch",
      device_id: "DEV-KONG-01",
      channel: "netbanking",
      client_context: {
        tpm_key_id: "tpmk-demo-002",
        tpm_attestation: "local-demo-software-emulated"
      }
    };
    const canonicalA = canonicalizePayload({ ...payloadA, timestamp: now, nonce: nonceA });
    const sigA = crypto.signatureProvider.signCanonical(canonicalA, "hmac-sha256").signature;
    const resA = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: payloadA,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": sigA,
        "x-qz-timestamp": String(now),
        "x-qz-nonce": nonceA,
        "x-qz-alg": "hmac-sha256"
      }
    });
    expect(resA.statusCode).toBe(401);
    expect(resA.json().error).toBe("identity_binding_failed");

    const nonceB = "binding-channel-1";
    const payloadB = {
      amount: 1200,
      beneficiary: "alice",
      account: "A-13",
      user_id: "CUS-KONG-01",
      session_id: "sess-channel",
      device_id: "DEV-KONG-01",
      channel: "mobile",
      client_context: {
        tpm_key_id: "tpmk-demo-002",
        tpm_attestation: "local-demo-software-emulated"
      }
    };
    const canonicalB = canonicalizePayload({ ...payloadB, timestamp: now + 2, nonce: nonceB });
    const sigB = crypto.signatureProvider.signCanonical(canonicalB, "hmac-sha256").signature;
    const resB = await app.inject({
      method: "POST",
      url: "/api/payment",
      payload: payloadB,
      headers: {
        "content-type": "application/json",
        "x-qz-signature": sigB,
        "x-qz-timestamp": String(now + 2),
        "x-qz-nonce": nonceB,
        "x-qz-alg": "hmac-sha256"
      }
    });
    expect(resB.statusCode).toBe(401);
    expect(resB.json().error).toBe("channel_not_allowed");
    await app.close();
  });

  it("evaluates internal enforce contract for plugin mode", async () => {
    const { app, crypto } = await makeApp();
    const now = Date.now();
    const nonce = "internal-enforce-1";
    const payload = { amount: 1250, beneficiary: "kong", account: "ACC-500" };
    const canonical = canonicalizePayload({ ...payload, timestamp: now, nonce });
    const signature = crypto.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;

    const res = await app.inject({
      method: "POST",
      url: "/internal/enforce",
      headers: {
        "content-type": "application/json",
        "x-qz-internal-token": "internal-token"
      },
      payload: {
        method: "POST",
        path: "/api/payment",
        headers: {
          "x-qz-signature": signature,
          "x-qz-timestamp": String(now),
          "x-qz-nonce": nonce,
          "x-qz-alg": "hmac-sha256",
          "content-type": "application/json"
        },
        body: payload,
        environment: "local",
        service_hint: "payment-service"
      }
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().decision).toBe("allow");
    expect(res.json().metadata.algorithm).toBe("hmac-sha256");
    await app.close();
  });
});
