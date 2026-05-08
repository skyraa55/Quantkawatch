import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createHash, generateKeyPairSync } from "node:crypto"
import { tmpdir } from "node:os"
import { join } from "node:path"
import Redis from "ioredis-mock"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { buildApp } from "../../src/core/build-app"
import type { AppEnv } from "../../src/config/env"

function defaultPolicies() {
  return {
    version: "1.0.0",
    signature_required_for_all_transactions: false,
    rules: []
  }
}

function defaultServices() {
  const now = new Date().toISOString()
  return {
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
        created_at: now,
        updated_at: now
      }
    ]
  }
}

describe("demo customers phase1", () => {
  let fixtureDir = ""

  beforeEach(() => {
    fixtureDir = mkdtempSync(join(tmpdir(), "qz-phase1-demo-"))
  })

  afterEach(() => {
    rmSync(fixtureDir, { recursive: true, force: true })
  })

  async function makeApp(dbPath?: string) {
    const policyPath = join(fixtureDir, "policies.json")
    const servicesPath = join(fixtureDir, "services.json")
    writeFileSync(policyPath, JSON.stringify(defaultPolicies(), null, 2))
    writeFileSync(servicesPath, JSON.stringify(defaultServices(), null, 2))

    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    })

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
      QZ_IDENTITY_REGISTRY_PATH: join(fixtureDir, "identity-registry.json"),
      QZ_DEVICE_REGISTRY_PATH: join(fixtureDir, "device-registry.json"),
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
      QZ_DEMO_CUSTOMER_DB_PATH: dbPath ?? join(fixtureDir, "demo-customers.sqlite"),
      ENABLE_WEAK_MPIN_DEMO: true,
      ENABLE_DEMO_ATTACK: false
    }

    const app = await buildApp({
      env,
      redisClient: new Redis() as never,
      fetchImpl: async (_url, requestInit) =>
        ({
          ok: true,
          status: 200,
          json: async () => ({
            transaction_id: createHash("sha1")
              .update(String(requestInit?.body ?? ""))
              .digest("hex")
              .slice(0, 12),
            status: "accepted"
          })
        }) as Response
    })

    return app
  }

  it("registers customer, sets MPIN and validates login", async () => {
    const app = await makeApp()

    const register = await app.inject({
      method: "POST",
      url: "/api/demo/customers/register",
      payload: {
        customerId: "FB-DEMO-000001",
        fullName: "Phase One",
        email: "phase1@example.com",
        phone: "+919900000001"
      }
    })
    expect(register.statusCode).toBe(201)

    const setMpin = await app.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000001/mpin",
      payload: { mpin: "1234" }
    })
    expect(setMpin.statusCode).toBe(200)

    const loginOk = await app.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000001/login",
      payload: { mpin: "1234" }
    })
    expect(loginOk.statusCode).toBe(200)

    const loginBad = await app.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000001/login",
      payload: { mpin: "0000" }
    })
    expect(loginBad.statusCode).toBe(401)

    const status = await app.inject({
      method: "GET",
      url: "/api/demo/customers/FB-DEMO-000001/status"
    })
    expect(status.statusCode).toBe(200)
    expect(status.json().customer.mpinStatus).toBe("vulnerable")

    await app.close()
  })

  it("persists customer/MPIN state after app restart", async () => {
    const dbPath = join(fixtureDir, "persist-demo-customers.sqlite")

    const app1 = await makeApp(dbPath)
    const register = await app1.inject({
      method: "POST",
      url: "/api/demo/customers/register",
      payload: {
        customerId: "FB-DEMO-000002",
        fullName: "Persist Demo"
      }
    })
    expect(register.statusCode).toBe(201)

    const setMpin = await app1.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000002/mpin",
      payload: { mpin: "4321" }
    })
    expect(setMpin.statusCode).toBe(200)
    await app1.close()

    const app2 = await makeApp(dbPath)
    const status = await app2.inject({
      method: "GET",
      url: "/api/demo/customers/FB-DEMO-000002/status"
    })
    expect(status.statusCode).toBe(200)
    expect(status.json().customer.customerId).toBe("FB-DEMO-000002")

    const login = await app2.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000002/login",
      payload: { mpin: "4321" }
    })
    expect(login.statusCode).toBe(200)
    await app2.close()
  })

  it("blocks vulnerable MPIN enrollment when weak mode is disabled", async () => {
    const app = await makeApp()
    await app.close()

    const policyPath = join(fixtureDir, "policies.json")
    const servicesPath = join(fixtureDir, "services.json")
    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    })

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
      QZ_IDENTITY_REGISTRY_PATH: join(fixtureDir, "identity-registry.json"),
      QZ_DEVICE_REGISTRY_PATH: join(fixtureDir, "device-registry.json"),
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
      QZ_DEMO_CUSTOMER_DB_PATH: join(fixtureDir, "disabled.sqlite"),
      ENABLE_WEAK_MPIN_DEMO: false,
      ENABLE_DEMO_ATTACK: false
    }

    writeFileSync(policyPath, JSON.stringify(defaultPolicies(), null, 2))
    writeFileSync(servicesPath, JSON.stringify(defaultServices(), null, 2))

    const disabledApp = await buildApp({ env, redisClient: new Redis() as never })

    const register = await disabledApp.inject({
      method: "POST",
      url: "/api/demo/customers/register",
      payload: {
        customerId: "FB-DEMO-000003",
        fullName: "Weak Disabled"
      }
    })
    expect(register.statusCode).toBe(201)

    const setMpin = await disabledApp.inject({
      method: "POST",
      url: "/api/demo/customers/FB-DEMO-000003/mpin",
      payload: { mpin: "9876" }
    })
    expect(setMpin.statusCode).toBe(403)

    await disabledApp.close()
  })
})
