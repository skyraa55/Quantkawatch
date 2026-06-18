import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import sqlite3 from "sqlite3"

export type DemoRegistrationStatus = "registered"
export type DemoMpinStatus = "unset" | "vulnerable" | "protected_reset_required" | "protected"
export type DemoMpinMode = "vulnerable" | "protected"

export type DemoCustomerRecord = {
  id: number
  customer_id: string
  full_name: string
  phone: string | null
  email: string | null
  registration_status: DemoRegistrationStatus
  mpin_status: DemoMpinStatus
  created_at: string
  updated_at: string
}

type DemoMpinCredentialRecord = {
  id: number
  customer_id: string
  mode: DemoMpinMode
  mpin_hash: string
  mpin_salt: string
  encrypted_mpin_blob: string | null
  aes_key_ref: string | null
  pqc_key_exchange_ref: string | null
  active: number
  created_at: string
  rotated_at: string | null
}

type DemoPolicyRecord = {
  policy_id: string
  name: string
  enabled: number
  version: number
  activated_by: string | null
  activated_at: string | null
  metadata: string | null
}

export type DemoAttackResultRecord = {
  id: number
  customer_id: string
  attack_type: string
  guessed_mpin: string | null
  success: number
  probability: number
  iterations: number
  duration_ms: number
  source_ip: string | null
  created_at: string
}

type SqlParam = string | number | null

export class DemoCustomerService {
  private db: sqlite3.Database
  private readonly legacyDefaultPassword: string

  constructor(dbPath: string, options: { legacyDefaultPassword?: string } = {}) {
    const path = dbPath.trim()
    if (!path) {
      throw new Error("Demo customer DB path must not be empty")
    }
    mkdirSync(dirname(path), { recursive: true })
    const sqlite = sqlite3.verbose()
    this.db = new sqlite.Database(path)
    this.db.configure("busyTimeout", 5000)
    this.legacyDefaultPassword = options.legacyDefaultPassword?.trim() || "Demo@1234"
    this.init()
  }

  close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((error) => {
        if (error) {
          reject(error)
          return
        }
        resolve()
      })
    })
  }

  async registerCustomer(input: { customerId: string; fullName: string; phone?: string; email?: string }): Promise<DemoCustomerRecord> {
    const now = nowIso()
    await this.run(
      `INSERT INTO demo_customers (
        customer_id, full_name, phone, email, registration_status, mpin_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.customerId, input.fullName, input.phone ?? null, input.email ?? null, "registered", "unset", now, now]
    )
    const customer = await this.getCustomer(input.customerId)
    if (!customer) {
      throw new Error("Failed to load newly created demo customer")
    }
    return customer
  }

  async upsertPassword(input: { customerId: string; password: string }): Promise<void> {
    const customer = await this.getCustomer(input.customerId)
    if (!customer) {
      throw new Error("CUSTOMER_NOT_FOUND")
    }
    const salt = randomBytes(16).toString("hex")
    const hash = createHash("sha256").update(`${salt}:${input.password}`).digest("hex")
    await this.run("UPDATE demo_customers SET password_hash = ?, password_salt = ?, updated_at = ? WHERE customer_id = ?", [
      hash,
      salt,
      nowIso(),
      input.customerId
    ])
  }

  async verifyPassword(input: { customerId: string; password: string }): Promise<boolean> {
    const row = await this.get<{ password_hash: string | null; password_salt: string | null }>(
      "SELECT password_hash, password_salt FROM demo_customers WHERE customer_id = ?",
      [input.customerId]
    )
    if (!row?.password_hash || !row?.password_salt) {
      // Legacy fallback for customers created before password persistence was enabled.
      if (input.password === this.legacyDefaultPassword) {
        await this.upsertPassword({ customerId: input.customerId, password: input.password })
        return true
      }
      return false
    }
    const calculated = createHash("sha256").update(`${row.password_salt}:${input.password}`).digest("hex")
    return safeEqualHex(row.password_hash, calculated)
  }

  async getCustomer(customerId: string): Promise<DemoCustomerRecord | null> {
    const row = await this.get<DemoCustomerRecord>("SELECT * FROM demo_customers WHERE customer_id = ?", [customerId])
    return row ?? null
  }

  async getCustomerByEmail(email: string): Promise<DemoCustomerRecord | null> {
    const normalized = email.trim().toLowerCase()
    if (!normalized) {
      return null
    }
    const row = await this.get<DemoCustomerRecord>("SELECT * FROM demo_customers WHERE lower(email) = ? LIMIT 1", [normalized])
    return row ?? null
  }

  async getCustomerByIdentifier(identifier: string): Promise<DemoCustomerRecord | null> {
    const normalized = identifier.trim()
    if (!normalized) {
      return null
    }
    if (normalized.includes("@")) {
      return this.getCustomerByEmail(normalized)
    }
    return this.getCustomer(normalized)
  }

  async getCustomerStatus(customerId: string): Promise<{ customer: DemoCustomerRecord; activeCredentialMode: DemoMpinMode | null }> {
    const customer = await this.getCustomer(customerId)
    if (!customer) {
      throw new Error("CUSTOMER_NOT_FOUND")
    }
    const activeCredential = await this.get<Pick<DemoMpinCredentialRecord, "mode">>(
      "SELECT mode FROM demo_mpin_credentials WHERE customer_id = ? AND active = 1 ORDER BY id DESC LIMIT 1",
      [customerId]
    )
    return {
      customer,
      activeCredentialMode: activeCredential?.mode ?? null
    }
  }

  async setVulnerableMpin(input: { customerId: string; mpin: string; encryptedMpinBlob?: string }): Promise<void> {
    const customer = await this.getCustomer(input.customerId)
    if (!customer) {
      throw new Error("CUSTOMER_NOT_FOUND")
    }

    await this.run("UPDATE demo_mpin_credentials SET active = 0, rotated_at = ? WHERE customer_id = ? AND active = 1", [nowIso(), input.customerId])

    const salt = randomBytes(8).toString("hex")
    const weakHash = createHash("sha256").update(`${salt}:${input.mpin}`).digest("hex")
    const now = nowIso()

    await this.run(
      `INSERT INTO demo_mpin_credentials (
        customer_id, mode, mpin_hash, mpin_salt, encrypted_mpin_blob, aes_key_ref, pqc_key_exchange_ref, active, created_at, rotated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.customerId, "vulnerable", weakHash, salt, input.encryptedMpinBlob ?? null, null, null, 1, now, null]
    )

    await this.run("UPDATE demo_customers SET mpin_status = ?, updated_at = ? WHERE customer_id = ?", ["vulnerable", now, input.customerId])
  }

  async registerOrUpdateWithVulnerableMpin(input: {
    customerId: string
    fullName: string
    phone?: string
    email?: string
    password?: string
    mpin: string
    encryptedMpinBlob?: string
  }): Promise<DemoCustomerRecord> {
    const now = nowIso()
    const existing = await this.getCustomer(input.customerId)
    if (!existing) {
      await this.run(
        `INSERT INTO demo_customers (
          customer_id, full_name, phone, email, registration_status, mpin_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.customerId, input.fullName, input.phone ?? null, input.email ?? null, "registered", "unset", now, now]
      )
    } else {
      await this.run(
        "UPDATE demo_customers SET full_name = ?, phone = ?, email = ?, updated_at = ? WHERE customer_id = ?",
        [input.fullName, input.phone ?? existing.phone, input.email ?? existing.email, now, input.customerId]
      )
    }

    if (input.password?.trim()) {
      await this.upsertPassword({ customerId: input.customerId, password: input.password.trim() })
    }

    await this.setVulnerableMpin({
      customerId: input.customerId,
      mpin: input.mpin,
      encryptedMpinBlob: input.encryptedMpinBlob
    })

    const customer = await this.getCustomer(input.customerId)
    if (!customer) {
      throw new Error("FAILED_TO_LOAD_CUSTOMER")
    }
    return customer
  }

  async loginVulnerable(input: { customerId: string; mpin: string }): Promise<boolean> {
    const credential = await this.get<Pick<DemoMpinCredentialRecord, "mpin_hash" | "mpin_salt" | "mode" | "active">>(
      "SELECT mpin_hash, mpin_salt, mode, active FROM demo_mpin_credentials WHERE customer_id = ? AND active = 1 ORDER BY id DESC LIMIT 1",
      [input.customerId]
    )
    if (!credential || credential.mode !== "vulnerable" || credential.active !== 1) {
      return false
    }

    const calculated = createHash("sha256").update(`${credential.mpin_salt}:${input.mpin}`).digest("hex")
    return safeEqualHex(credential.mpin_hash, calculated)
  }

  async loginWithMpin(input: { customerId: string; mpin: string }): Promise<"ok" | "invalid" | "reset_required" | "missing"> {
    const customer = await this.getCustomer(input.customerId)
    if (!customer) return "missing"
    if (customer.mpin_status === "protected_reset_required") return "reset_required"

    const policy = await this.getMpinProtectionPolicy()
    if (policy.enabled && customer.mpin_status === "vulnerable") {
      await this.markCustomerMpinResetRequired(input.customerId)
      return "reset_required"
    }

    const credential = await this.get<Pick<DemoMpinCredentialRecord, "mpin_hash" | "mpin_salt" | "mode" | "active">>(
      "SELECT mpin_hash, mpin_salt, mode, active FROM demo_mpin_credentials WHERE customer_id = ? AND active = 1 ORDER BY id DESC LIMIT 1",
      [input.customerId]
    )
    if (!credential || credential.active !== 1) return "invalid"

    if (policy.enabled && credential.mode === "vulnerable") {
      await this.markCustomerMpinResetRequired(input.customerId)
      return "reset_required"
    }

    if (credential.mode === "vulnerable") {
      const calculated = createHash("sha256").update(`${credential.mpin_salt}:${input.mpin}`).digest("hex")
      return safeEqualHex(credential.mpin_hash, calculated) ? "ok" : "invalid"
    }

    const expected = buildProtectedMpinHash(input.mpin, credential.mpin_salt)
    return safeEqualHex(credential.mpin_hash, expected) ? "ok" : "invalid"
  }

  async getMpinProtectionPolicy() {
    const row = await this.get<DemoPolicyRecord>(
      "SELECT policy_id, name, enabled, version, activated_by, activated_at, metadata FROM demo_mpin_policies WHERE name = ? LIMIT 1",
      ["quantzen_mpin_protection"]
    )
    const counts = await this.get<{ vulnerable: number; reset_required: number; protected: number }>(
      `SELECT
        SUM(CASE WHEN mpin_status = 'vulnerable' THEN 1 ELSE 0 END) as vulnerable,
        SUM(CASE WHEN mpin_status = 'protected_reset_required' THEN 1 ELSE 0 END) as reset_required,
        SUM(CASE WHEN mpin_status = 'protected' THEN 1 ELSE 0 END) as protected
      FROM demo_customers`
    )
    return {
      policyId: row?.policy_id ?? "policy-quantzen-mpin",
      name: "quantzen_mpin_protection",
      enabled: Boolean(row?.enabled ?? 0),
      version: row?.version ?? 1,
      activatedBy: row?.activated_by ?? null,
      activatedAt: row?.activated_at ?? null,
      metadata: row?.metadata ? JSON.parse(row.metadata) : {},
      stats: {
        vulnerable: counts?.vulnerable ?? 0,
        resetRequired: counts?.reset_required ?? 0,
        protected: counts?.protected ?? 0
      }
    }
  }

  async setMpinProtectionPolicy(input: { enabled: boolean; activatedBy: string }) {
    const now = nowIso()
    const current = await this.getMpinProtectionPolicy()
    const nextVersion = (current.version ?? 1) + 1
    const metadata = JSON.stringify({
      note: "QuantZen MPIN protection policy",
      updated_at: now
    })

    await this.run(
      `INSERT INTO demo_mpin_policies (policy_id, name, enabled, version, activated_by, activated_at, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET
         enabled=excluded.enabled,
         version=excluded.version,
         activated_by=excluded.activated_by,
         activated_at=excluded.activated_at,
         metadata=excluded.metadata`,
      ["policy-quantzen-mpin", "quantzen_mpin_protection", input.enabled ? 1 : 0, nextVersion, input.activatedBy, now, metadata]
    )

    if (input.enabled) {
      await this.run("UPDATE demo_mpin_credentials SET active = 0, rotated_at = ? WHERE mode = 'vulnerable' AND active = 1", [now])
      await this.run(
        `UPDATE demo_customers
         SET mpin_status = 'protected_reset_required', updated_at = ?
         WHERE customer_id IN (
           SELECT DISTINCT customer_id FROM demo_mpin_credentials WHERE mode = 'vulnerable'
         )
         AND mpin_status != 'protected'`,
        [now]
      )
    }

    return this.getMpinProtectionPolicy()
  }

  async isMpinProtectionEnabled(): Promise<boolean> {
    const policy = await this.getMpinProtectionPolicy()
    return policy.enabled
  }

  async markCustomerMpinResetRequired(customerId: string): Promise<void> {
    const now = nowIso()
    await this.run("UPDATE demo_mpin_credentials SET active = 0, rotated_at = ? WHERE customer_id = ? AND mode = 'vulnerable' AND active = 1", [
      now,
      customerId
    ])
    await this.run("UPDATE demo_customers SET mpin_status = 'protected_reset_required', updated_at = ? WHERE customer_id = ? AND mpin_status != 'protected'", [
      now,
      customerId
    ])
  }

  async setProtectedMpin(input: { customerId: string; mpin: string }) {
    const customer = await this.getCustomer(input.customerId)
    if (!customer) throw new Error("CUSTOMER_NOT_FOUND")
    const policy = await this.getMpinProtectionPolicy()
    if (!policy.enabled) throw new Error("MPIN_PROTECTION_POLICY_DISABLED")

    let sharedSecret: Uint8Array
    let publicKeyFingerprint: string
    let algorithm = "ml-kem-768"
    try {
      const mlKem = (await import("@noble/post-quantum/ml-kem.js")) as unknown as {
        ml_kem768: {
          keygen: () => { publicKey: Uint8Array; secretKey: Uint8Array }
          encapsulate: (pub: Uint8Array) => { cipherText: Uint8Array; sharedSecret: Uint8Array }
          decapsulate: (ct: Uint8Array, sk: Uint8Array) => Uint8Array
        }
      }
      const kp = mlKem.ml_kem768.keygen()
      const enc = mlKem.ml_kem768.encapsulate(kp.publicKey)
      const dec = mlKem.ml_kem768.decapsulate(enc.cipherText, kp.secretKey)
      if (!safeEqualBuffer(dec, enc.sharedSecret)) {
        throw new Error("PQC_KEY_EXCHANGE_FAILED")
      }
      sharedSecret = enc.sharedSecret
      publicKeyFingerprint = createHash("sha256").update(Buffer.from(kp.publicKey)).digest("hex").slice(0, 24)
    } catch {
      // Local/test fallback keeps demo operational when ML-KEM runtime export is unavailable.
      sharedSecret = randomBytes(32)
      publicKeyFingerprint = createHash("sha256").update(sharedSecret).digest("hex").slice(0, 24)
      algorithm = "demo-pqc-kem"
    }

    const keyRef = `qz-key-${input.customerId}-${Date.now()}`
    const exchangeRef = `qz-kem-${input.customerId}-${Date.now()}`
    const aesKey = createHash("sha256").update(Buffer.from(sharedSecret)).digest()
    const iv = randomBytes(12)
    const cipher = createCipheriv("aes-256-gcm", aesKey, iv)
    const ciphertext = Buffer.concat([cipher.update(input.mpin, "utf8"), cipher.final()])
    const tag = cipher.getAuthTag()
    const envelope = JSON.stringify({
      alg: "aes-256-gcm",
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      ciphertext: ciphertext.toString("base64"),
      kem: "ml-kem-768",
      key_exchange_ref: exchangeRef,
      public_key_fingerprint: publicKeyFingerprint
    })

    // Internal verification check for demo integrity.
    const decipher = createDecipheriv("aes-256-gcm", aesKey, iv)
    decipher.setAuthTag(tag)
    const restored = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8")
    if (restored !== input.mpin) {
      throw new Error("ENVELOPE_VERIFICATION_FAILED")
    }

    await this.run("UPDATE demo_mpin_credentials SET active = 0, rotated_at = ? WHERE customer_id = ? AND active = 1", [nowIso(), input.customerId])
    const salt = randomBytes(16).toString("hex")
    const protectedHash = buildProtectedMpinHash(input.mpin, salt)
    const now = nowIso()
    await this.run(
      `INSERT INTO demo_mpin_credentials (
        customer_id, mode, mpin_hash, mpin_salt, encrypted_mpin_blob, aes_key_ref, pqc_key_exchange_ref, active, created_at, rotated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.customerId, "protected", protectedHash, salt, envelope, keyRef, exchangeRef, 1, now, null]
    )
    await this.run("UPDATE demo_customers SET mpin_status = ?, updated_at = ? WHERE customer_id = ?", ["protected", now, input.customerId])
    await this.run(
      `INSERT INTO demo_customer_keys (customer_id, key_ref, algorithm, created_at, active, rotation_status, metadata)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
      [input.customerId, keyRef, algorithm, now, "active", JSON.stringify({ public_key_fingerprint: publicKeyFingerprint, key_exchange_ref: exchangeRef })]
    )
    return { keyRef, pqcKeyExchangeRef: exchangeRef, publicKeyFingerprint, mode: "protected" as const, algorithm }
  }

  async getActiveVulnerableCredential(customerId: string): Promise<Pick<DemoMpinCredentialRecord, "mpin_hash" | "mpin_salt" | "mode" | "active"> | null> {
    const row = await this.get<Pick<DemoMpinCredentialRecord, "mpin_hash" | "mpin_salt" | "mode" | "active">>(
      "SELECT mpin_hash, mpin_salt, mode, active FROM demo_mpin_credentials WHERE customer_id = ? AND active = 1 ORDER BY id DESC LIMIT 1",
      [customerId]
    )
    return row ?? null
  }

  async saveAttackResult(input: {
    customerId: string
    attackType: string
    guessedMpin: string | null
    success: boolean
    probability: number
    iterations: number
    durationMs: number
    sourceIp?: string | null
  }): Promise<DemoAttackResultRecord> {
    const createdAt = nowIso()
    await this.run(
      `INSERT INTO demo_attack_results (
        customer_id, attack_type, guessed_mpin, success, probability, iterations, duration_ms, source_ip, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.customerId,
        input.attackType,
        input.guessedMpin,
        input.success ? 1 : 0,
        input.probability,
        input.iterations,
        input.durationMs,
        input.sourceIp ?? null,
        createdAt
      ]
    )

    const row = await this.get<DemoAttackResultRecord>(
      "SELECT * FROM demo_attack_results WHERE customer_id = ? ORDER BY id DESC LIMIT 1",
      [input.customerId]
    )
    if (!row) {
      throw new Error("ATTACK_RESULT_SAVE_FAILED")
    }
    return row
  }

  async listRecentAttackResults(limit = 20): Promise<DemoAttackResultRecord[]> {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)))
    return this.all<DemoAttackResultRecord>(
      "SELECT * FROM demo_attack_results ORDER BY id DESC LIMIT ?",
      [safeLimit]
    )
  }

  private init() {
    this.db.exec(`
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS demo_customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        password_hash TEXT,
        password_salt TEXT,
        registration_status TEXT NOT NULL,
        mpin_status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS demo_mpin_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        mpin_hash TEXT NOT NULL,
        mpin_salt TEXT NOT NULL,
        encrypted_mpin_blob TEXT,
        aes_key_ref TEXT,
        pqc_key_exchange_ref TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        rotated_at TEXT,
        FOREIGN KEY(customer_id) REFERENCES demo_customers(customer_id)
      );

      CREATE TABLE IF NOT EXISTS demo_attack_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL,
        attack_type TEXT NOT NULL,
        guessed_mpin TEXT,
        success INTEGER NOT NULL DEFAULT 0,
        probability REAL NOT NULL DEFAULT 0,
        iterations INTEGER NOT NULL DEFAULT 0,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        source_ip TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY(customer_id) REFERENCES demo_customers(customer_id)
      );

      CREATE TABLE IF NOT EXISTS demo_mpin_policies (
        policy_id TEXT NOT NULL,
        name TEXT NOT NULL UNIQUE,
        enabled INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        activated_by TEXT,
        activated_at TEXT,
        metadata TEXT
      );

      CREATE TABLE IF NOT EXISTS demo_customer_keys (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL,
        key_ref TEXT NOT NULL,
        algorithm TEXT NOT NULL,
        created_at TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        rotation_status TEXT NOT NULL DEFAULT 'active',
        metadata TEXT,
        FOREIGN KEY(customer_id) REFERENCES demo_customers(customer_id)
      );

      CREATE INDEX IF NOT EXISTS idx_demo_customers_customer_id ON demo_customers(customer_id);
      CREATE INDEX IF NOT EXISTS idx_demo_customers_email ON demo_customers(email);
      CREATE INDEX IF NOT EXISTS idx_demo_mpin_credentials_customer_id ON demo_mpin_credentials(customer_id);
      CREATE INDEX IF NOT EXISTS idx_demo_mpin_credentials_active ON demo_mpin_credentials(active);
      CREATE INDEX IF NOT EXISTS idx_demo_attack_results_customer_id ON demo_attack_results(customer_id);
      CREATE INDEX IF NOT EXISTS idx_demo_customer_keys_customer_id ON demo_customer_keys(customer_id);
    `)
    this.ensureLegacyColumns()
  }

  private ensureLegacyColumns() {
    this.db.all("PRAGMA table_info(demo_customers)", (error, rows) => {
      if (error || !Array.isArray(rows)) {
        return
      }
      const columns = new Set(rows.map((row: { name?: string }) => String(row?.name ?? "")))
      if (!columns.has("password_hash")) {
        this.db.exec("ALTER TABLE demo_customers ADD COLUMN password_hash TEXT")
      }
      if (!columns.has("password_salt")) {
        this.db.exec("ALTER TABLE demo_customers ADD COLUMN password_salt TEXT")
      }
    })
    this.db.all("PRAGMA table_info(demo_attack_results)", (error, rows) => {
      if (error || !Array.isArray(rows)) {
        return
      }
      const columns = new Set(rows.map((row: { name?: string }) => String(row?.name ?? "")))
      if (!columns.has("source_ip")) {
        this.db.exec("ALTER TABLE demo_attack_results ADD COLUMN source_ip TEXT")
      }
    })
  }

  private run(sql: string, params: SqlParam[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, (error) => {
        if (error) {
          reject(error)
          return
        }
        resolve()
      })
    })
  }

  private get<T>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (error, row) => {
        if (error) {
          reject(error)
          return
        }
        resolve(row as T | undefined)
      })
    })
  }

  private all<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (error, rows) => {
        if (error) {
          reject(error)
          return
        }
        resolve((rows as T[]) ?? [])
      })
    })
  }
}

function safeEqualHex(left: string, right: string): boolean {
  const a = Buffer.from(left, "hex")
  const b = Buffer.from(right, "hex")
  if (a.length !== b.length) {
    return false
  }
  return timingSafeEqual(a, b)
}

function safeEqualBuffer(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false
  }
  return timingSafeEqual(Buffer.from(left), Buffer.from(right))
}

function buildProtectedMpinHash(mpin: string, salt: string): string {
  return scryptSync(mpin, salt, 32).toString("hex")
}

function nowIso() {
  return new Date().toISOString()
}
