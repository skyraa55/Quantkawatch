import { randomUUID } from "node:crypto"
import type { FastifyInstance } from "fastify"
import { DemoCustomerService } from "../services/demo-customer-service"

type CompatTransaction = {
  reference: string
  type: "FUND_TRANSFER" | "BILL_PAYMENT" | "CC_PAYMENT" | "DC_PAYMENT"
  beneficiary: string
  amount: number
  method: string
  status: "SUCCESS" | "FAILED" | "PENDING"
  createdAt: string
  remarks: string
}

type CompatBeneficiary = {
  id: string
  name: string
  bank: string
  accountNo: string
  ifsc: string
  upiId?: string
}

type CompatBiller = {
  id: string
  name: string
  category: string
  dueDate: string
  amount: number
}

type CompatDevice = {
  id: string
  name: string
  location: string
  lastActiveAt: string
  trusted: boolean
}

type CompatSecurity = {
  twoFactorEnabled: boolean
  passwordUpdatedAt: string
}

type CompatCard = {
  outstanding: number
  minDue: number
  limit: number
  dailyLimit: number
  frozen: boolean
  cardNumber: string
  cardHolder: string
  expiryDate: string
  network: string
}

type CompatUser = {
  customerId: string
  email: string
  mobile: string
  fullName: string
  password: string
  balance: number
  accountNumber: string
  branch: string
  lastLoginAt: string
  beneficiaries: CompatBeneficiary[]
  transactions: CompatTransaction[]
  security: CompatSecurity
  devices: CompatDevice[]
  creditCard: CompatCard
  billers: CompatBiller[]
}

type CompatResponse<T> = {
  success: boolean
  data: T | null
  error: string | null
  code: string
  request_id: string
}

type ForwardFailure = {
  ok: false
  statusCode: number
  code: string
  message: string
}

type ForwardResult = { ok: true; data: Record<string, unknown> | null } | ForwardFailure

type CompatProfile = "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1"
type CompatAlgorithm = "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid"
type CompatChannel = "netbanking" | "mobile" | "corporate" | "upi" | "card_credit" | "card_debit" | "generic"

type BindingContext = {
  userId: string
  deviceId: string
  sessionId: string
  tpmKeyId: string
  tpmAttestation: string
}

type BindingInitResult = ForwardFailure | { ok: true; data: BindingContext }
type StepUpResult = ForwardFailure | { ok: true; payload: Record<string, unknown> }

type SecureForwardInput = {
  requestId: string
  url: string
  profile: CompatProfile
  algorithm: CompatAlgorithm
  channel: CompatChannel
  serviceId: string
  payload: Record<string, unknown>
}

type TransferBody = {
  customerId?: string
  recipient?: string
  amount?: number
  method?: string
  remarks?: string
  upiId?: string
  payeeName?: string
}

type BillPayBody = {
  customerId?: string
  billerName?: string
  amount?: number
  category?: string
  dueDate?: string
}

type CardPayBody = {
  customerId?: string
  amount?: number
  note?: string
}

const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

const demoBillers: CompatBiller[] = [
  { id: "bill-1", name: "BESCOM Power", category: "Electricity", dueDate: "2026-04-14", amount: 2860 },
  { id: "bill-2", name: "Jio Postpaid", category: "Mobile", dueDate: "2026-04-11", amount: 799 }
]

const demoBeneficiaries: CompatBeneficiary[] = [
  { id: "ben-1", name: "Priya Kapoor", bank: "HDFC Bank", accountNo: "****3821", ifsc: "HDFC0001234", upiId: "priya@okhdfc" },
  { id: "ben-2", name: "Arjun Mehta", bank: "ICICI Bank", accountNo: "****7742", ifsc: "ICIC0005678", upiId: "arjun@okicici" },
  { id: "ben-3", name: "Sneha Verma", bank: "SBI", accountNo: "****1209", ifsc: "SBIN0009012", upiId: "sneha@oksbi" }
]

const demoDevices: CompatDevice[] = [
  { id: "device-1", name: "MacBook Pro", location: "Bengaluru, IN", lastActiveAt: new Date().toISOString(), trusted: true },
  { id: "device-2", name: "iPhone 15", location: "Bengaluru, IN", lastActiveAt: "2026-04-07T18:20:00.000Z", trusted: true },
  { id: "device-3", name: "Chrome on Windows", location: "Pune, IN", lastActiveAt: "2026-04-04T08:55:00.000Z", trusted: false }
]

const compatIdentity = {
  userId: "CUS-WEB-001",
  deviceId: "DEVICE-WEB-001",
  tpmKeyId: "tpmk-demo-001",
  tpmAttestation: "local-demo-software-emulated"
}

function nowIso() {
  return new Date().toISOString()
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString()
}

function genRef() {
  const rand = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  return `TXN${Date.now()}${rand}`
}

function genCustomerId() {
  return `FB-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
}

function withMask(accountNo: string) {
  const cleaned = accountNo.replace(/\s+/g, "")
  if (cleaned.length <= 4) {
    return cleaned
  }
  return `****${cleaned.slice(-4)}`
}

function parsePositiveAmount(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value
  }
  return undefined
}

function buildDemoTransactions(): CompatTransaction[] {
  return [
    {
      reference: "TXN-FB-00019",
      type: "FUND_TRANSFER",
      beneficiary: "Priya Kapoor",
      amount: 5000,
      method: "IMPS",
      status: "SUCCESS",
      createdAt: daysAgo(0),
      remarks: "Rent payment"
    },
    {
      reference: "TXN-FB-00018",
      type: "CC_PAYMENT",
      beneficiary: "Fake Bank Platinum Card",
      amount: 3500,
      method: "INTERNAL",
      status: "SUCCESS",
      createdAt: daysAgo(1),
      remarks: "Credit card bill"
    },
    {
      reference: "TXN-FB-00017",
      type: "FUND_TRANSFER",
      beneficiary: "Arjun Mehta",
      amount: 12000,
      method: "NEFT",
      status: "SUCCESS",
      createdAt: daysAgo(3),
      remarks: "Loan repayment"
    }
  ]
}

function seedUser(overrides?: Partial<Pick<CompatUser, "customerId" | "email" | "mobile" | "fullName" | "password">>): CompatUser {
  const baseFullName = overrides?.fullName ?? "Ayush Raj"
  return {
    customerId: overrides?.customerId ?? "FB-2024-00042",
    email: overrides?.email ?? "demo@fakebank.com",
    mobile: overrides?.mobile ?? "9876543210",
    fullName: baseFullName,
    password: overrides?.password ?? "Demo@1234",
    balance: 125000,
    accountNumber: "278102345612",
    branch: "Fake Bank Digital Branch",
    lastLoginAt: nowIso(),
    beneficiaries: demoBeneficiaries.map((item) => ({ ...item })),
    transactions: buildDemoTransactions(),
    security: {
      twoFactorEnabled: true,
      passwordUpdatedAt: "2026-03-14T10:10:00.000Z"
    },
    devices: demoDevices.map((item) => ({ ...item })),
    creditCard: {
      outstanding: 18500,
      minDue: 1850,
      limit: 150000,
      dailyLimit: 50000,
      frozen: false,
      cardNumber: "**** **** **** 4291",
      cardHolder: baseFullName.toUpperCase(),
      expiryDate: "08/28",
      network: "World Elite"
    },
    billers: demoBillers.map((item) => ({ ...item }))
  }
}

function normalizeMethod(method: string): "UPI" | "NETBANKING" | "IMPS" | "NEFT" | "RTGS" | "BILLPAY" | "INTERNAL" {
  const upper = method.toUpperCase()
  if (upper === "UPI" || upper === "NETBANKING" || upper === "IMPS" || upper === "NEFT" || upper === "RTGS" || upper === "BILLPAY" || upper === "INTERNAL") {
    return upper
  }
  return "UPI"
}

function ok<T>(requestId: string, data: T, code = "OK"): CompatResponse<T> {
  return {
    success: true,
    data,
    error: null,
    code,
    request_id: requestId
  }
}

function fail(requestId: string, code: string, error: string): CompatResponse<null> {
  return {
    success: false,
    data: null,
    error,
    code,
    request_id: requestId
  }
}

function toCompatCode(input: string | undefined, statusCode: number): string {
  const normalized = String(input ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  return normalized || `HTTP_${statusCode}`
}

function parseInjectedBody(response: { payload?: string; body?: string }): Record<string, unknown> | null {
  const raw = typeof response.payload === "string" ? response.payload : typeof response.body === "string" ? response.body : ""
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function findAuditIdByTransactionId(logsPayload: unknown, transactionId: string): string | undefined {
  const payloadRecord = asRecord(logsPayload)
  const logs = Array.isArray(payloadRecord?.logs) ? payloadRecord.logs : []
  for (const entry of logs) {
    const record = asRecord(entry)
    if (!record) {
      continue
    }
    const candidateTransactionId = readString(record.transaction_id)
    const candidateAuditId = readString(record.id)
    if (candidateTransactionId === transactionId && candidateAuditId) {
      return candidateAuditId
    }
  }
  return undefined
}

function compatFailure(statusCode: number, code: string, message: string): ForwardFailure {
  return {
    ok: false,
    statusCode,
    code,
    message
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function requiresBodyTimestamp(profile: CompatProfile): boolean {
  return profile !== "payment-v1"
}

function parseForwardFailure(response: { statusCode: number; payload?: string; body?: string }): ForwardResult {
  const payload = parseInjectedBody(response)
  if (response.statusCode < 400) {
    return { ok: true, data: payload }
  }

  const errorCode = typeof payload?.error === "string" ? payload.error : undefined
  const reason =
    (typeof payload?.reason === "string" && payload.reason) ||
    (typeof payload?.message === "string" && payload.message) ||
    (typeof payload?.error === "string" && payload.error) ||
    `Request failed with status ${response.statusCode}`

  return {
    ok: false,
    statusCode: response.statusCode,
    code: toCompatCode(errorCode, response.statusCode),
    message: reason
  }
}

async function initBindingContext(
  app: FastifyInstance,
  input: { requestId: string; channel: CompatChannel }
): Promise<BindingInitResult> {
  const response = await app.inject({
    method: "POST",
    url: "/api/session/init",
    headers: { "x-request-id": input.requestId },
    payload: {
      user_id: compatIdentity.userId,
      device_id: compatIdentity.deviceId,
      channel: input.channel
    }
  })
  if (response.statusCode >= 400) {
    return parseForwardFailure(response)
  }

  const payload = parseInjectedBody(response)
  const session = asRecord(payload?.session)
  const deviceSummary = asRecord(payload?.device_summary)
  if (!session) {
    const code = toCompatCode(readString(payload?.error), 503)
    const reason =
      readString(payload?.note) ||
      readString(payload?.error) ||
      "Unable to initialize secure session context for frontend compatibility."
    return compatFailure(503, code, reason)
  }

  const sessionId = readString(session.session_id)
  const userId = readString(session.user_id)
  const deviceId = readString(session.device_id)
  if (!sessionId || !userId || !deviceId) {
    return compatFailure(503, "BINDING_CONTEXT_INVALID", "Secure session context response is incomplete.")
  }

  const tpmKeyId = readString(deviceSummary?.tpm_key_id) ?? compatIdentity.tpmKeyId
  const tpmAttestation = readString(deviceSummary?.tpm_attestation) ?? compatIdentity.tpmAttestation
  return {
    ok: true,
    data: {
      sessionId,
      userId,
      deviceId,
      tpmKeyId,
      tpmAttestation
    }
  }
}

async function maybeIssueStepUpToken(
  app: FastifyInstance,
  input: {
    requestId: string
    profile: CompatProfile
    serviceId: string
    userId: string
    payload: Record<string, unknown>
    timestamp?: number
    nonce?: string
  }
): Promise<StepUpResult> {
  const prepared = await app.inject({
    method: "POST",
    url: "/api/stepup/prepare",
    headers: { "x-request-id": input.requestId },
    payload: {
      profile: input.profile,
      payload: { ...input.payload, step_up_token: undefined },
      timestamp: input.timestamp,
      nonce: input.nonce
    }
  })
  if (prepared.statusCode >= 400) {
    return parseForwardFailure(prepared)
  }
  const preparedBody = parseInjectedBody(prepared)
  const stepUpRequired = preparedBody?.step_up_required === true
  if (!stepUpRequired) {
    return { ok: true, payload: input.payload }
  }

  const transactionBindingHash = readString(preparedBody?.transaction_binding_hash)
  if (!transactionBindingHash) {
    return compatFailure(503, "STEP_UP_BINDING_INVALID", "Missing transaction binding hash for step-up authorization.")
  }

  const issued = await app.inject({
    method: "POST",
    url: "/api/stepup/issue",
    headers: { "x-request-id": input.requestId },
    payload: {
      user_id: input.userId,
      transaction_binding_hash: transactionBindingHash,
      profile: input.profile,
      service_id: input.serviceId,
      purpose: "high_value_transfer",
      ttl_seconds: 300
    }
  })
  if (issued.statusCode >= 400) {
    return parseForwardFailure(issued)
  }
  const issuedBody = parseInjectedBody(issued)
  const tokenWrapper = asRecord(issuedBody?.token)
  const stepUpToken = readString(tokenWrapper?.token)
  if (!stepUpToken) {
    return compatFailure(503, "STEP_UP_TOKEN_MISSING", "Unable to issue a valid step-up token.")
  }

  return {
    ok: true,
    payload: {
      ...input.payload,
      step_up_token: stepUpToken
    }
  }
}

async function forwardReadRoute(
  app: FastifyInstance,
  input: { requestId: string; url: string }
): Promise<{ ok: true; data: unknown } | ForwardFailure> {
  const response = await app.inject({
    method: "GET",
    url: input.url,
    headers: { "x-request-id": input.requestId }
  })
  if (response.statusCode >= 400) {
    return parseForwardFailure(response)
  }
  return {
    ok: true,
    data: parseInjectedBody(response)
  }
}

async function forwardSignedToProtectedRoute(app: FastifyInstance, input: SecureForwardInput): Promise<ForwardResult> {
  const bindingResult = await initBindingContext(app, {
    requestId: input.requestId,
    channel: input.channel
  })
  if (!bindingResult.ok) {
    return bindingResult
  }

  const bindingData = bindingResult.data
  let payload: Record<string, unknown> = {
    ...input.payload,
    user_id: bindingData.userId,
    device_id: bindingData.deviceId,
    session_id: bindingData.sessionId
  }

  const existingContext = asRecord(payload.client_context) ?? {}
  payload.client_context = {
    ...existingContext,
    source: "frontend_compat",
    tpm_key_id: bindingData.tpmKeyId,
    tpm_attestation: bindingData.tpmAttestation
  }

  let timestamp: number | undefined
  let nonce: string | undefined
  if (requiresBodyTimestamp(input.profile)) {
    const existingTimestamp = typeof payload.timestamp === "number" && Number.isFinite(payload.timestamp) ? payload.timestamp : undefined
    const existingNonce = readString(payload.nonce)
    timestamp = existingTimestamp ?? Date.now()
    nonce = existingNonce ?? randomUUID()
    payload.timestamp = timestamp
    payload.nonce = nonce
  }

  const stepUpResult = await maybeIssueStepUpToken(app, {
    requestId: input.requestId,
    profile: input.profile,
    serviceId: input.serviceId,
    userId: bindingData.userId,
    payload,
    timestamp,
    nonce
  })
  if (!stepUpResult.ok) {
    return stepUpResult
  }
  payload = stepUpResult.payload

  const signing = await app.inject({
    method: "POST",
    url: "/api/sdk/sign",
    headers: { "x-request-id": input.requestId },
    payload: {
      profile: input.profile,
      payload,
      algorithm: input.algorithm,
      timestamp,
      nonce
    }
  })
  if (signing.statusCode >= 400) {
    return parseForwardFailure(signing)
  }

  const signingBody = parseInjectedBody(signing)
  const signedPayload = asRecord(signingBody?.signed_payload)
  const signedHeaders = asRecord(signingBody?.headers)
  if (!signedPayload || !signedHeaders) {
    return compatFailure(503, "SIGNING_RESPONSE_INVALID", "QuantZen signing response payload is invalid.")
  }

  const headers: Record<string, string> = { "x-request-id": input.requestId }
  for (const [key, value] of Object.entries(signedHeaders)) {
    if (typeof value === "string") {
      headers[key] = value
    }
  }
  if (!headers["content-type"]) {
    headers["content-type"] = "application/json"
  }

  const forwarded = await app.inject({
    method: "POST",
    url: input.url,
    headers,
    payload: signedPayload
  })
  return parseForwardFailure(forwarded)
}

export function registerFrontendCompatRoutes(app: FastifyInstance) {
  const users = new Map<string, CompatUser>()
  const emailToCustomerId = new Map<string, string>()
  const demoCustomerService = new DemoCustomerService(process.env.QZ_DEMO_CUSTOMER_DB_PATH ?? "/tmp/quantzen-demo-customers.sqlite", {
    legacyDefaultPassword: "Demo@1234"
  })

  const defaultUser = seedUser()
  users.set(defaultUser.customerId, defaultUser)
  emailToCustomerId.set(defaultUser.email.toLowerCase(), defaultUser.customerId)

  const getUser = (customerId?: string) => (customerId ? users.get(customerId) : undefined)

  const ensureCompatUser = (input: { customerId: string; email: string; mobile: string; fullName: string }) => {
    const existing = users.get(input.customerId)
    if (existing) {
      emailToCustomerId.set(input.email.toLowerCase(), input.customerId)
      return existing
    }
    const seeded = seedUser({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      fullName: input.fullName
    })
    users.set(input.customerId, seeded)
    emailToCustomerId.set(input.email.toLowerCase(), input.customerId)
    return seeded
  }

  app.addHook("onClose", async () => {
    await demoCustomerService.close()
  })

  app.get("/api/v1/healthz", async (request, reply) => {
    return reply.send(
      ok(String(request.id), {
        status: "ok",
        service: "frontend-new-compat"
      })
    )
  })

  app.post("/api/v1/auth/login", async (request, reply) => {
    const body = (request.body ?? {}) as { identifier?: string; password?: string }
    const identifier = body.identifier?.trim()
    const password = body.password?.trim()
    const requestId = String(request.id)

    if (!identifier || !password) {
      return reply.status(400).send(fail(requestId, "AUTH_MISSING_CREDENTIALS", "Customer ID/email and password are required."))
    }

    const customerId = identifier.includes("@")
      ? emailToCustomerId.get(identifier.toLowerCase())
      : Array.from(users.values()).find((entry) => entry.customerId.toUpperCase() === identifier.toUpperCase())?.customerId
    const user = customerId ? users.get(customerId) : undefined

    if (user && user.password === password) {
      user.lastLoginAt = nowIso()
      return reply.send(ok(requestId, { customerId: user.customerId }))
    }

    // Persistent demo-customer fallback.
    const demoCustomer = await demoCustomerService.getCustomerByIdentifier(identifier)
    if (!demoCustomer) {
      return reply.status(401).send(fail(requestId, "AUTH_INVALID_CREDENTIALS", "Invalid customer ID/email or password."))
    }
    const accepted = await demoCustomerService.verifyPassword({
      customerId: demoCustomer.customer_id,
      password
    })
    if (!accepted) {
      return reply.status(401).send(fail(requestId, "AUTH_INVALID_CREDENTIALS", "Invalid customer ID/email or password."))
    }

    ensureCompatUser({
      customerId: demoCustomer.customer_id,
      email: demoCustomer.email ?? `${demoCustomer.customer_id.toLowerCase()}@demo.local`,
      mobile: demoCustomer.phone ?? "9000000000",
      fullName: demoCustomer.full_name
    }).lastLoginAt = nowIso()
    return reply.send(ok(requestId, { customerId: demoCustomer.customer_id }))
  })

  app.post("/api/v1/auth/register", async (request, reply) => {
    const body = (request.body ?? {}) as { fullName?: string; email?: string; mobile?: string; password?: string }
    const requestId = String(request.id)
    const fullName = body.fullName?.trim()
    const email = body.email?.trim().toLowerCase()
    const mobile = body.mobile?.trim()
    const password = body.password?.trim()

    if (!fullName || !email || !mobile || !password) {
      return reply.status(400).send(fail(requestId, "AUTH_INVALID_REGISTRATION", "fullName, email, mobile and password are required."))
    }
    const demoExisting = await demoCustomerService.getCustomerByEmail(email)
    if (emailToCustomerId.has(email) || demoExisting) {
      return reply.status(409).send(fail(requestId, "AUTH_EMAIL_EXISTS", "This email is already registered. Please login."))
    }

    let customerId = genCustomerId()
    while (users.has(customerId)) {
      customerId = genCustomerId()
    }

    const newUser = seedUser({
      customerId,
      email,
      mobile,
      fullName,
      password
    })
    users.set(customerId, newUser)
    emailToCustomerId.set(email, customerId)
    return reply.status(201).send(ok(requestId, { customerId }, "AUTH_REGISTERED"))
  })

  app.post("/api/v1/auth/provision", async (request, reply) => {
    const body = (request.body ?? {}) as {
      customerId?: string
      fullName?: string
      email?: string
      mobile?: string
      password?: string
    }
    const requestId = String(request.id)
    const customerId = body.customerId?.trim()
    const fullName = body.fullName?.trim()
    const email = body.email?.trim().toLowerCase()
    const mobile = body.mobile?.trim()
    const password = body.password?.trim() || "Demo@1234"

    if (!customerId || !fullName || !email || !mobile) {
      return reply.status(400).send(
        fail(requestId, "AUTH_INVALID_PROVISION", "customerId, fullName, email and mobile are required.")
      )
    }

    const existingById = users.get(customerId)
    if (existingById) {
      return reply.send(ok(requestId, { customerId: existingById.customerId }, "AUTH_PROVISIONED"))
    }

    const existingByEmailId = emailToCustomerId.get(email)
    if (existingByEmailId) {
      return reply.send(ok(requestId, { customerId: existingByEmailId }, "AUTH_PROVISIONED"))
    }

    // If persistent demo profile exists, bind compat runtime profile to that canonical ID.
    const demoById = await demoCustomerService.getCustomer(customerId)
    if (demoById) {
      ensureCompatUser({
        customerId: demoById.customer_id,
        email: demoById.email ?? email,
        mobile: demoById.phone ?? mobile,
        fullName: demoById.full_name
      })
      return reply.send(ok(requestId, { customerId: demoById.customer_id }, "AUTH_PROVISIONED"))
    }

    const demoByEmail = await demoCustomerService.getCustomerByEmail(email)
    if (demoByEmail) {
      ensureCompatUser({
        customerId: demoByEmail.customer_id,
        email: demoByEmail.email ?? email,
        mobile: demoByEmail.phone ?? mobile,
        fullName: demoByEmail.full_name
      })
      return reply.send(ok(requestId, { customerId: demoByEmail.customer_id }, "AUTH_PROVISIONED"))
    }

    const newUser = seedUser({
      customerId,
      email,
      mobile,
      fullName,
      password
    })
    users.set(customerId, newUser)
    emailToCustomerId.set(email, customerId)
    return reply.status(201).send(ok(requestId, { customerId }, "AUTH_PROVISIONED"))
  })

  app.get("/api/v1/bootstrap", async (request, reply) => {
    const requestId = String(request.id)
    const customerId = (request.query as { customerId?: string }).customerId?.trim()
    let user = getUser(customerId)
    if (!user && customerId) {
      const demoCustomer = await demoCustomerService.getCustomer(customerId)
      if (demoCustomer) {
        user = ensureCompatUser({
          customerId: demoCustomer.customer_id,
          email: demoCustomer.email ?? `${demoCustomer.customer_id.toLowerCase()}@demo.local`,
          mobile: demoCustomer.phone ?? "9000000000",
          fullName: demoCustomer.full_name
        })
      }
    }
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }

    return reply.send(
      ok(requestId, {
        user: {
          customerId: user.customerId,
          fullName: user.fullName,
          email: user.email,
          mobile: user.mobile,
          accountNumber: user.accountNumber,
          branch: user.branch,
          lastLoginAt: user.lastLoginAt
        },
        balance: user.balance,
        beneficiaries: user.beneficiaries,
        transactions: user.transactions,
        creditCard: user.creditCard,
        security: user.security,
        devices: user.devices,
        billers: user.billers
      })
    )
  })

  app.get("/api/v1/transactions", async (request, reply) => {
    const requestId = String(request.id)
    const customerId = (request.query as { customerId?: string }).customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    return reply.send(ok(requestId, { transactions: user.transactions }))
  })

  app.get("/api/v1/monitor/transactions", async (request, reply) => {
    const requestId = String(request.id)
    const result = await forwardReadRoute(app, {
      requestId,
      url: "/api/audit/logs"
    })
    if (!result.ok) {
      return reply.status(result.statusCode).send(fail(requestId, result.code, result.message))
    }
    return reply.send(ok(requestId, result.data))
  })

  app.get("/api/v1/monitor/report", async (request, reply) => {
    const requestId = String(request.id)
    const result = await forwardReadRoute(app, {
      requestId,
      url: "/api/audit/report"
    })
    if (!result.ok) {
      return reply.status(result.statusCode).send(fail(requestId, result.code, result.message))
    }
    return reply.send(ok(requestId, result.data))
  })

  app.get("/api/v1/transactions/:id", async (request, reply) => {
    const requestId = String(request.id)
    const transactionId = (request.params as { id?: string }).id?.trim()
    if (!transactionId) {
      return reply.status(400).send(fail(requestId, "TRANSACTION_ID_REQUIRED", "transaction id is required."))
    }

    let result = await forwardReadRoute(app, {
      requestId,
      url: `/api/transactions/${encodeURIComponent(transactionId)}`
    })
    if (!result.ok && result.statusCode === 404) {
      const logsResult = await forwardReadRoute(app, {
        requestId,
        url: "/api/audit/logs"
      })
      if (!logsResult.ok) {
        return reply.status(logsResult.statusCode).send(fail(requestId, logsResult.code, logsResult.message))
      }

      const auditId = findAuditIdByTransactionId(logsResult.data, transactionId)
      if (auditId) {
        result = await forwardReadRoute(app, {
          requestId,
          url: `/api/transactions/${encodeURIComponent(auditId)}`
        })
      }
    }
    if (!result.ok) {
      return reply.status(result.statusCode).send(fail(requestId, result.code, result.message))
    }
    return reply.send(ok(requestId, result.data))
  })

  app.get("/api/v1/receipts/:transactionId", async (request, reply) => {
    const requestId = String(request.id)
    const transactionId = (request.params as { transactionId?: string }).transactionId?.trim()
    if (!transactionId) {
      return reply.status(400).send(fail(requestId, "TRANSACTION_ID_REQUIRED", "transaction id is required."))
    }

    const result = await forwardReadRoute(app, {
      requestId,
      url: `/api/receipts/${encodeURIComponent(transactionId)}`
    })
    if (!result.ok) {
      return reply.status(result.statusCode).send(fail(requestId, result.code, result.message))
    }
    return reply.send(ok(requestId, result.data))
  })

  app.post("/api/v1/beneficiaries", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as { customerId?: string; beneficiary?: Partial<CompatBeneficiary> }
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    const beneficiary = body.beneficiary
    if (!beneficiary?.name || !beneficiary.accountNo || !beneficiary.ifsc) {
      return reply.status(400).send(fail(requestId, "BENEFICIARY_INVALID", "Beneficiary name, accountNo and ifsc are required."))
    }

    const entry: CompatBeneficiary = {
      id: `ben-${Date.now()}`,
      name: beneficiary.name,
      bank: beneficiary.bank ?? "Other Bank",
      accountNo: withMask(beneficiary.accountNo),
      ifsc: beneficiary.ifsc.toUpperCase()
    }
    const maybeUpi = beneficiary.upiId?.trim()
    if (maybeUpi) {
      entry.upiId = maybeUpi
    }
    user.beneficiaries = [entry, ...user.beneficiaries]
    return reply.status(201).send(ok(requestId, entry, "BENEFICIARY_CREATED"))
  })

  app.post("/api/v1/payments/transfer", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as TransferBody
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    const amount = parsePositiveAmount(body.amount)
    const method = normalizeMethod(body.method ?? "UPI")
    const recipient = body.recipient?.trim()

    if (!amount) {
      return reply.status(400).send(fail(requestId, "TRANSFER_INVALID_AMOUNT", "Enter a valid amount."))
    }
    if (!recipient) {
      return reply.status(400).send(fail(requestId, "TRANSFER_RECIPIENT_MISSING", "Recipient details are missing."))
    }
    if (user.creditCard.frozen && method === "UPI") {
      return reply.status(400).send(fail(requestId, "TRANSFER_BLOCKED_CARD_FROZEN", "Payments are temporarily blocked while the card is frozen."))
    }
    if (amount > user.balance) {
      return reply.status(400).send(fail(requestId, "TRANSFER_INSUFFICIENT_BALANCE", "Insufficient balance."))
    }

    const transferResult = await forwardTransferToExistingRoute(app, requestId, body, method)
    if (!transferResult.ok) {
      return reply.status(transferResult.statusCode).send(fail(requestId, transferResult.code, transferResult.message))
    }

    const upstreamPayload = asRecord(transferResult.data) ?? {}
    const upstreamTransactionId = readString(upstreamPayload.transaction_id)
    const upstreamStatus = readString(upstreamPayload.status)?.toUpperCase()
    const normalizedUpiStatus =
      method === "UPI" && (upstreamStatus === "PENDING" || upstreamStatus === "SUCCESS" || upstreamStatus === "FAILED")
        ? upstreamStatus
        : undefined
    const newTxnStatus: CompatTransaction["status"] =
      method === "UPI"
        ? normalizedUpiStatus === "FAILED"
          ? "FAILED"
          : normalizedUpiStatus === "PENDING"
            ? "PENDING"
            : "SUCCESS"
        : "SUCCESS"
    const shouldDeductBalance = newTxnStatus === "SUCCESS"
    const reference = upstreamTransactionId ?? genRef()

    const newTxn: CompatTransaction = {
      reference,
      type: "FUND_TRANSFER",
      beneficiary: recipient,
      amount,
      method,
      status: newTxnStatus,
      createdAt: nowIso(),
      remarks: body.remarks?.trim() ?? ""
    }

    if (shouldDeductBalance) {
      user.balance = Number((user.balance - amount).toFixed(2))
    }
    user.transactions = [newTxn, ...user.transactions]

    return reply.send(
      ok(
        requestId,
        {
          reference,
          transactionId: upstreamTransactionId ?? reference,
          beneficiary: recipient,
          amount,
          method,
          upiStatus: normalizedUpiStatus ?? (method === "UPI" ? "SUCCESS" : undefined),
          providerName: readString(upstreamPayload.provider_name),
          providerReference: readString(upstreamPayload.provider_reference),
          providerPaymentId: readString(upstreamPayload.provider_payment_id),
          paymentUrl: readString(upstreamPayload.payment_url),
          newBalance: user.balance,
          remarks: newTxn.remarks
        },
        "TRANSFER_ACCEPTED"
      )
    )
  })

  app.post("/api/v1/bills/pay", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as BillPayBody
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    const amount = parsePositiveAmount(body.amount)
    const billerName = body.billerName?.trim()
    if (!billerName) {
      return reply.status(400).send(fail(requestId, "BILLER_MISSING", "Select a biller first."))
    }
    if (!amount) {
      return reply.status(400).send(fail(requestId, "BILL_INVALID_AMOUNT", "Enter a valid bill amount."))
    }
    if (amount > user.balance) {
      return reply.status(400).send(fail(requestId, "BILL_INSUFFICIENT_BALANCE", "Insufficient balance."))
    }

    const billResult = await forwardSignedToProtectedRoute(app, {
      requestId,
      url: "/api/payment",
      profile: "payment-v1",
      algorithm: "rsa",
      channel: "mobile",
      serviceId: "payment-service",
      payload: {
        amount,
        beneficiary: billerName,
        account: user.accountNumber,
        customer_id: user.customerId,
        channel: "mobile"
      }
    })
    if (!billResult.ok) {
      return reply.status(billResult.statusCode).send(fail(requestId, billResult.code, billResult.message))
    }

    const remarks = `${body.category ?? "Utilities"} bill due ${body.dueDate ?? nowIso().slice(0, 10)}`
    const newTxn: CompatTransaction = {
      reference: genRef(),
      type: "BILL_PAYMENT",
      beneficiary: billerName,
      amount,
      method: "BILLPAY",
      status: "SUCCESS",
      createdAt: nowIso(),
      remarks
    }

    user.balance = Number((user.balance - amount).toFixed(2))
    user.transactions = [newTxn, ...user.transactions]

    return reply.send(
      ok(
        requestId,
        {
          reference: newTxn.reference,
          beneficiary: billerName,
          amount,
          method: newTxn.method,
          newBalance: user.balance
        },
        "BILL_PAYMENT_ACCEPTED"
      )
    )
  })

  app.post("/api/v1/cards/pay", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as CardPayBody
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    const amount = parsePositiveAmount(body.amount)
    if (!amount) {
      return reply.status(400).send(fail(requestId, "CARD_PAYMENT_INVALID_AMOUNT", "Enter a valid payment amount."))
    }
    if (amount > user.creditCard.outstanding) {
      return reply.status(400).send(fail(requestId, "CARD_PAYMENT_EXCEEDS_OUTSTANDING", "Amount cannot exceed outstanding balance."))
    }
    if (amount > user.balance) {
      return reply.status(400).send(fail(requestId, "CARD_PAYMENT_INSUFFICIENT_BALANCE", "Insufficient savings balance."))
    }

    const cardResult = await forwardSignedToProtectedRoute(app, {
      requestId,
      url: "/api/card/credit/pay",
      profile: "card-credit-v1",
      algorithm: "ml-dsa",
      channel: "card_credit",
      serviceId: "card-credit-payment-service",
      payload: {
        amount,
        currency: "INR",
        card_last4: "4291",
        card_network: "VISA",
        card_holder: user.creditCard.cardHolder,
        expiry: user.creditCard.expiryDate,
        note: "Credit card payment",
        channel: "card_credit",
        customer_id: user.customerId,
        timestamp: Date.now(),
        nonce: randomUUID()
      }
    })
    if (!cardResult.ok) {
      return reply.status(cardResult.statusCode).send(fail(requestId, cardResult.code, cardResult.message))
    }

    const ref = genRef()
    user.balance = Number((user.balance - amount).toFixed(2))
    user.creditCard.outstanding = Number(Math.max(0, user.creditCard.outstanding - amount).toFixed(2))
    user.creditCard.minDue = Number(Math.max(100, user.creditCard.outstanding * 0.05).toFixed(2))
    user.transactions = [
      {
        reference: ref,
        type: "CC_PAYMENT",
        beneficiary: "Fake Bank Platinum Card",
        amount,
        method: "INTERNAL",
        status: "SUCCESS",
        createdAt: nowIso(),
        remarks: "Credit card payment"
      },
      ...user.transactions
    ]

    return reply.send(
      ok(
        requestId,
        {
          reference: ref,
          paymentAmount: amount,
          newOutstanding: user.creditCard.outstanding,
          newMinDue: user.creditCard.minDue,
          newBalance: user.balance
        },
        "CARD_PAYMENT_ACCEPTED"
      )
    )
  })

  app.post("/api/v1/cards/debit/pay", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as CardPayBody
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    const amount = parsePositiveAmount(body.amount)
    if (!amount) {
      return reply.status(400).send(fail(requestId, "DEBIT_CARD_PAYMENT_INVALID_AMOUNT", "Enter a valid payment amount."))
    }
    if (amount > user.balance) {
      return reply.status(400).send(fail(requestId, "DEBIT_CARD_PAYMENT_INSUFFICIENT_BALANCE", "Insufficient savings balance."))
    }

    const debitCardResult = await forwardSignedToProtectedRoute(app, {
      requestId,
      url: "/api/card/debit/pay",
      profile: "card-debit-v1",
      algorithm: "ml-dsa",
      channel: "card_debit",
      serviceId: "card-debit-payment-service",
      payload: {
        amount,
        currency: "INR",
        card_last4: "8217",
        card_network: "RUPAY",
        card_holder: user.fullName.toUpperCase(),
        expiry: "11/29",
        note: body.note?.trim() || "Debit card payment",
        channel: "card_debit",
        customer_id: user.customerId,
        timestamp: Date.now(),
        nonce: randomUUID()
      }
    })
    if (!debitCardResult.ok) {
      return reply.status(debitCardResult.statusCode).send(fail(requestId, debitCardResult.code, debitCardResult.message))
    }

    const ref = genRef()
    user.balance = Number((user.balance - amount).toFixed(2))
    user.transactions = [
      {
        reference: ref,
        type: "DC_PAYMENT",
        beneficiary: "Fake Bank Debit Card",
        amount,
        method: "INTERNAL",
        status: "SUCCESS",
        createdAt: nowIso(),
        remarks: body.note?.trim() || "Debit card payment"
      },
      ...user.transactions
    ]

    return reply.send(
      ok(
        requestId,
        {
          reference: ref,
          paymentAmount: amount,
          newBalance: user.balance
        },
        "DEBIT_CARD_PAYMENT_ACCEPTED"
      )
    )
  })

  app.patch("/api/v1/cards/settings", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as { customerId?: string; dailyLimit?: number; frozen?: boolean }
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    if (typeof body.dailyLimit === "number" && Number.isFinite(body.dailyLimit) && body.dailyLimit > 0) {
      user.creditCard.dailyLimit = body.dailyLimit
    }
    if (typeof body.frozen === "boolean") {
      user.creditCard.frozen = body.frozen
    }
    return reply.send(ok(requestId, { creditCard: user.creditCard }, "CARD_SETTINGS_UPDATED"))
  })

  app.patch("/api/v1/profile", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as { customerId?: string; fullName?: string; email?: string; mobile?: string }
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    if (body.fullName?.trim()) {
      user.fullName = body.fullName.trim()
      user.creditCard.cardHolder = user.fullName.toUpperCase()
    }
    if (body.email?.trim()) {
      emailToCustomerId.delete(user.email.toLowerCase())
      user.email = body.email.trim().toLowerCase()
      emailToCustomerId.set(user.email, user.customerId)
    }
    if (body.mobile?.trim()) {
      user.mobile = body.mobile.trim()
    }
    return reply.send(
      ok(requestId, {
        user: {
          customerId: user.customerId,
          fullName: user.fullName,
          email: user.email,
          mobile: user.mobile,
          accountNumber: user.accountNumber,
          branch: user.branch,
          lastLoginAt: user.lastLoginAt
        }
      }, "PROFILE_UPDATED")
    )
  })

  app.patch("/api/v1/security", async (request, reply) => {
    const requestId = String(request.id)
    const body = (request.body ?? {}) as { customerId?: string; twoFactorEnabled?: boolean; passwordUpdatedAt?: string }
    const customerId = body.customerId?.trim()
    const user = getUser(customerId)
    if (!customerId || !user) {
      return reply.status(404).send(fail(requestId, "USER_NOT_FOUND", "User profile not found for the provided customerId."))
    }
    if (typeof body.twoFactorEnabled === "boolean") {
      user.security.twoFactorEnabled = body.twoFactorEnabled
    }
    if (body.passwordUpdatedAt?.trim()) {
      user.security.passwordUpdatedAt = body.passwordUpdatedAt.trim()
    }
    return reply.send(ok(requestId, { security: user.security }, "SECURITY_UPDATED"))
  })
}

async function forwardTransferToExistingRoute(
  app: FastifyInstance,
  requestId: string,
  body: TransferBody,
  method: "UPI" | "NETBANKING" | "IMPS" | "NEFT" | "RTGS" | "BILLPAY" | "INTERNAL"
): Promise<ForwardResult> {
  const customerId = body.customerId?.trim() || "frontend-user"

  if (method === "UPI") {
    const upiIdFromBody = body.upiId?.trim()
    const payeeName = body.payeeName?.trim() || body.recipient?.trim() || "Recipient"
    return forwardSignedToProtectedRoute(app, {
      requestId,
      url: "/api/upi/create",
      profile: "upi-payment-v1",
      algorithm: "ml-dsa",
      channel: "upi",
      serviceId: "upi-payment-service",
      payload: {
        amount: body.amount,
        currency: "INR",
        upi_id: upiIdFromBody || (body.recipient ? `${body.recipient.replace(/\s+/g, "").toLowerCase()}@upi` : "receiver@upi"),
        payee_name: payeeName,
        note: body.remarks ?? "UPI transfer",
        channel: "upi",
        customer_id: customerId,
        timestamp: Date.now(),
        nonce: randomUUID()
      }
    })
  }

  if (method === "NETBANKING") {
    return forwardSignedToProtectedRoute(app, {
      requestId,
      url: "/api/netbanking/transfer",
      profile: "netbanking-transfer-v1",
      algorithm: "ml-dsa",
      channel: "netbanking",
      serviceId: "netbanking-transfer-service",
      payload: {
        amount: body.amount,
        currency: "INR",
        payer_account: "000000000001",
        payee_account: "000000000002",
        beneficiary_id: body.recipient ?? "beneficiary",
        channel: "netbanking",
        transaction_type: "NETBANKING",
        customer_id: customerId,
        timestamp: Date.now(),
        nonce: randomUUID()
      }
    })
  }

  return forwardSignedToProtectedRoute(app, {
    requestId,
    url: "/api/payment",
    profile: "payment-v1",
    algorithm: "rsa",
    channel: "mobile",
    serviceId: "payment-service",
    payload: {
      amount: body.amount,
      beneficiary: body.recipient ?? "Recipient",
      account: "000000000001",
      customer_id: customerId,
      channel: "mobile"
    }
  })
}
