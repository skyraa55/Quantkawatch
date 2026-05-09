import type { FastifyInstance } from "fastify"
import { z } from "zod"
import type { AppEnv } from "../config/env"
import { DemoCustomerService } from "../services/demo-customer-service"
import { GroverMpinAttackService } from "../services/grover-mpin-attack-service"

const customerIdSchema = z.string().min(1).max(64).regex(/^FB-[A-Z0-9-]+$/i, "customerId must look like FB-xxxx")
const mpinSchema = z.string().regex(/^\d{4}$/, "mpin must be exactly 4 digits")

const registerBodySchema = z.object({
  customerId: customerIdSchema.optional(),
  fullName: z.string().min(2).max(120),
  phone: z.string().min(7).max(20).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(120).optional()
})

const setMpinBodySchema = z.object({
  mpin: mpinSchema,
  encryptedMpinBlob: z.string().max(2048).optional()
})

const registerWithMpinBodySchema = z.object({
  customerId: customerIdSchema,
  fullName: z.string().min(2).max(120),
  phone: z.string().min(7).max(20).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(120).optional(),
  mpin: mpinSchema,
  encryptedMpinBlob: z.string().max(2048).optional()
})

const loginBodySchema = z.object({
  mpin: mpinSchema
})

const identifierLoginBodySchema = z.object({
  identifier: z.string().min(1),
  mpin: mpinSchema
})

const protectedMpinResetBodySchema = z.object({
  identifier: z.string().min(1),
  phone: z.string().min(7).max(20),
  mpin: mpinSchema
})

export function registerDemoCustomerRoutes(app: FastifyInstance, env: AppEnv) {
  const service = new DemoCustomerService(env.QZ_DEMO_CUSTOMER_DB_PATH, { legacyDefaultPassword: "Demo@1234" })
  const attackService = new GroverMpinAttackService(service)

  app.addHook("onClose", async () => {
    await service.close()
  })

  app.post("/api/demo/customers/register", async (request, reply) => {
    const parsed = registerBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        code: "DEMO_CUSTOMER_REGISTER_INVALID",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const requestId = String(request.id)
    const body = parsed.data
    const customerId = body.customerId?.trim() || genCustomerId()

    try {
      const customer = await service.registerCustomer({
        customerId,
        fullName: body.fullName.trim(),
        phone: body.phone?.trim(),
        email: body.email?.trim().toLowerCase()
      })
      if (body.password?.trim()) {
        await service.upsertPassword({ customerId, password: body.password.trim() })
      }
      app.log.info({ event: "DEMO_CUSTOMER_REGISTERED", customer_id: customer.customer_id, request_id: requestId })
      return reply.status(201).send({
        request_id: requestId,
        customer: {
          customerId: customer.customer_id,
          fullName: customer.full_name,
          email: customer.email,
          phone: customer.phone,
          registrationStatus: customer.registration_status,
          mpinStatus: customer.mpin_status,
          createdAt: customer.created_at,
          updatedAt: customer.updated_at
        }
      })
    } catch (error) {
      if (isUniqueError(error)) {
        return reply.status(409).send({
          request_id: requestId,
          code: "DEMO_CUSTOMER_EXISTS",
          message: "Customer already exists"
        })
      }
      throw error
    }
  })

  app.post("/api/demo/customers/:customerId/mpin", async (request, reply) => {
    if (!env.ENABLE_WEAK_MPIN_DEMO) {
      return reply.status(403).send({
        request_id: String(request.id),
        code: "WEAK_MPIN_DEMO_DISABLED",
        message: "Weak MPIN demo enrollment is disabled"
      })
    }

    const customerId = customerIdSchema.safeParse((request.params as { customerId?: string }).customerId)
    if (!customerId.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_CUSTOMER_ID",
        message: customerId.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const parsed = setMpinBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_MPIN",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    try {
      await service.setVulnerableMpin({
        customerId: customerId.data,
        mpin: parsed.data.mpin,
        encryptedMpinBlob: parsed.data.encryptedMpinBlob
      })
      app.log.warn({ event: "DEMO_MPIN_SET_WEAK", customer_id: customerId.data, request_id: String(request.id) })
      return reply.send({
        request_id: String(request.id),
        customerId: customerId.data,
        mpinStatus: "vulnerable"
      })
    } catch (error) {
      if (isMissingCustomerError(error)) {
        return reply.status(404).send({
          request_id: String(request.id),
          code: "CUSTOMER_NOT_FOUND",
          message: "Demo customer not found"
        })
      }
      throw error
    }
  })

  app.post("/api/demo/customers/register-with-mpin", async (request, reply) => {
    if (!env.ENABLE_WEAK_MPIN_DEMO) {
      return reply.status(403).send({
        request_id: String(request.id),
        code: "WEAK_MPIN_DEMO_DISABLED",
        message: "Weak MPIN demo enrollment is disabled"
      })
    }

    const parsed = registerWithMpinBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "DEMO_REGISTER_MPIN_INVALID",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const body = parsed.data
    const customer = await service.registerOrUpdateWithVulnerableMpin({
      customerId: body.customerId.trim(),
      fullName: body.fullName.trim(),
      phone: body.phone?.trim(),
      email: body.email?.trim().toLowerCase(),
      password: body.password?.trim(),
      mpin: body.mpin,
      encryptedMpinBlob: body.encryptedMpinBlob
    })

    app.log.warn({ event: "DEMO_CUSTOMER_REGISTERED_WITH_MPIN", customer_id: customer.customer_id, request_id: String(request.id) })
    return reply.send({
      request_id: String(request.id),
      customer: {
        customerId: customer.customer_id,
        fullName: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        registrationStatus: customer.registration_status,
        mpinStatus: customer.mpin_status,
        createdAt: customer.created_at,
        updatedAt: customer.updated_at
      }
    })
  })

  app.post("/api/demo/customers/:customerId/login", async (request, reply) => {
    const customerId = customerIdSchema.safeParse((request.params as { customerId?: string }).customerId)
    if (!customerId.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_CUSTOMER_ID",
        message: customerId.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const parsed = loginBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_MPIN",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const status = await service.getCustomerStatus(customerId.data).catch((error: unknown) => {
      if (isMissingCustomerError(error)) {
        return null
      }
      throw error
    })

    if (!status) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    const loginResult = await service.loginWithMpin({ customerId: customerId.data, mpin: parsed.data.mpin })
    if (loginResult === "reset_required") {
      return reply.status(403).send({
        request_id: String(request.id),
        code: "MPIN_RESET_REQUIRED",
        message: "Customer must generate a protected MPIN before login."
      })
    }
    if (loginResult !== "ok") {
      app.log.warn({ event: "DEMO_MPIN_LOGIN_FAILED", customer_id: customerId.data, request_id: String(request.id) })
      return reply.status(401).send({
        request_id: String(request.id),
        code: "DEMO_MPIN_INVALID",
        message: "Invalid customer ID or MPIN"
      })
    }

    app.log.info({ event: "DEMO_MPIN_LOGIN_SUCCESS", customer_id: customerId.data, request_id: String(request.id) })
    return reply.send({
      request_id: String(request.id),
      customerId: customerId.data,
      login: "success",
      mpinStatus: status.customer.mpin_status
    })
  })

  app.post("/api/demo/customers/login-by-identifier", async (request, reply) => {
    const parsed = identifierLoginBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_IDENTIFIER_LOGIN",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const identifier = parsed.data.identifier.trim()
    const customer =
      identifier.includes("@")
        ? await service.getCustomerByEmail(identifier)
        : await service.getCustomer(identifier)

    if (!customer) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    const loginResult = await service.loginWithMpin({ customerId: customer.customer_id, mpin: parsed.data.mpin })
    if (loginResult === "reset_required") {
      return reply.status(403).send({
        request_id: String(request.id),
        code: "MPIN_RESET_REQUIRED",
        message: "Customer must generate a protected MPIN before login."
      })
    }
    if (loginResult !== "ok") {
      app.log.warn({ event: "DEMO_MPIN_LOGIN_FAILED", customer_id: customer.customer_id, request_id: String(request.id) })
      return reply.status(401).send({
        request_id: String(request.id),
        code: "DEMO_MPIN_INVALID",
        message: "Invalid customer ID/email or MPIN"
      })
    }

    app.log.info({ event: "DEMO_MPIN_LOGIN_SUCCESS", customer_id: customer.customer_id, request_id: String(request.id) })
    const latest = await service.getCustomerStatus(customer.customer_id)
    return reply.send({
      request_id: String(request.id),
      customerId: customer.customer_id,
      login: "success",
      mpinStatus: latest.customer.mpin_status
    })
  })

  app.get("/api/demo/customers/:customerId/status", async (request, reply) => {
    const customerId = customerIdSchema.safeParse((request.params as { customerId?: string }).customerId)
    if (!customerId.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_CUSTOMER_ID",
        message: customerId.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const status = await service.getCustomerStatus(customerId.data).catch((error: unknown) => {
      if (isMissingCustomerError(error)) {
        return null
      }
      throw error
    })

    if (!status) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    return reply.send({
      request_id: String(request.id),
      customer: {
        customerId: status.customer.customer_id,
        fullName: status.customer.full_name,
        email: status.customer.email,
        phone: status.customer.phone,
        registrationStatus: status.customer.registration_status,
        mpinStatus: status.customer.mpin_status,
        activeCredentialMode: status.activeCredentialMode,
        createdAt: status.customer.created_at,
        updatedAt: status.customer.updated_at
      }
    })
  })

  app.get("/api/demo/customers/resolve", async (request, reply) => {
    const identifier = ((request.query as { identifier?: string }).identifier ?? "").trim()
    if (!identifier) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_IDENTIFIER",
        message: "identifier is required"
      })
    }

    const customer =
      identifier.includes("@")
        ? await service.getCustomerByEmail(identifier)
        : await service.getCustomer(identifier)

    if (!customer) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    return reply.send({
      request_id: String(request.id),
      customer: {
        customerId: customer.customer_id,
        email: customer.email,
        fullName: customer.full_name
      }
    })
  })

  app.post("/api/demo/customers/password-login", async (request, reply) => {
    const parsed = z
      .object({
        identifier: z.string().min(1),
        password: z.string().min(1)
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_PASSWORD_LOGIN",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const customer = await service.getCustomerByIdentifier(parsed.data.identifier)
    if (!customer) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    const accepted = await service.verifyPassword({ customerId: customer.customer_id, password: parsed.data.password })
    if (!accepted) {
      return reply.status(401).send({
        request_id: String(request.id),
        code: "AUTH_INVALID_CREDENTIALS",
        message: "Invalid customer ID/email or password."
      })
    }

    return reply.send({
      request_id: String(request.id),
      customerId: customer.customer_id,
      login: "success"
    })
  })

  app.get("/api/control/policies/mpin-protection", async (request, reply) => {
    const policy = await service.getMpinProtectionPolicy()
    return reply.send({ request_id: String(request.id), policy })
  })

  app.post("/api/control/policies/mpin-protection/enable", async (request, reply) => {
    const policy = await service.setMpinProtectionPolicy({ enabled: true, activatedBy: "control-panel-admin" })
    app.log.warn({ event: "MPIN_PROTECTION_ENABLED", policy_version: policy.version, request_id: String(request.id) })
    return reply.send({ request_id: String(request.id), policy })
  })

  app.post("/api/control/policies/mpin-protection/disable", async (request, reply) => {
    const policy = await service.setMpinProtectionPolicy({ enabled: false, activatedBy: "control-panel-admin" })
    app.log.warn({ event: "MPIN_PROTECTION_DISABLED", policy_version: policy.version, request_id: String(request.id) })
    return reply.send({ request_id: String(request.id), policy })
  })

  app.post("/api/demo/customers/:customerId/mpin/protected", async (request, reply) => {
    const customerId = customerIdSchema.safeParse((request.params as { customerId?: string }).customerId)
    if (!customerId.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_CUSTOMER_ID",
        message: customerId.error.issues.map((issue) => issue.message).join("; ")
      })
    }
    const parsed = setMpinBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_MPIN",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    try {
      const result = await service.setProtectedMpin({ customerId: customerId.data, mpin: parsed.data.mpin })
      app.log.info({ event: "DEMO_PROTECTED_MPIN_SET", customer_id: customerId.data, request_id: String(request.id) })
      return reply.send({ request_id: String(request.id), customerId: customerId.data, mode: result.mode, keyRef: result.keyRef, pqcKeyExchangeRef: result.pqcKeyExchangeRef })
    } catch (error) {
      if (error instanceof Error && error.message === "MPIN_PROTECTION_POLICY_DISABLED") {
        return reply.status(409).send({
          request_id: String(request.id),
          code: "MPIN_PROTECTION_POLICY_DISABLED",
          message: "Enable QuantZen MPIN protection policy before protected MPIN enrollment."
        })
      }
      if (isMissingCustomerError(error)) {
        return reply.status(404).send({
          request_id: String(request.id),
          code: "CUSTOMER_NOT_FOUND",
          message: "Demo customer not found"
        })
      }
      throw error
    }
  })

  app.post("/api/demo/customers/protected-mpin-reset", async (request, reply) => {
    const parsed = protectedMpinResetBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send({
        request_id: String(request.id),
        code: "INVALID_PROTECTED_MPIN_RESET",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    const customer = await service.getCustomerByIdentifier(parsed.data.identifier)
    if (!customer) {
      return reply.status(404).send({
        request_id: String(request.id),
        code: "CUSTOMER_NOT_FOUND",
        message: "Demo customer not found"
      })
    }

    const submittedPhone = parsed.data.phone.replace(/\D/g, "")
    const storedPhone = (customer.phone ?? "").replace(/\D/g, "")
    if (!storedPhone || submittedPhone !== storedPhone) {
      app.log.warn({ event: "DEMO_PROTECTED_MPIN_RESET_PHONE_MISMATCH", customer_id: customer.customer_id, request_id: String(request.id) })
      return reply.status(401).send({
        request_id: String(request.id),
        code: "PHONE_VERIFICATION_FAILED",
        message: "Mobile number does not match the registered customer profile."
      })
    }

    try {
      const result = await service.setProtectedMpin({ customerId: customer.customer_id, mpin: parsed.data.mpin })
      app.log.info({ event: "DEMO_PROTECTED_MPIN_RESET", customer_id: customer.customer_id, request_id: String(request.id), key_ref: result.keyRef })
      return reply.send({
        request_id: String(request.id),
        customerId: customer.customer_id,
        mode: result.mode,
        keyRef: result.keyRef,
        pqcKeyExchangeRef: result.pqcKeyExchangeRef
      })
    } catch (error) {
      if (error instanceof Error && error.message === "MPIN_PROTECTION_POLICY_DISABLED") {
        return reply.status(409).send({
          request_id: String(request.id),
          code: "MPIN_PROTECTION_POLICY_DISABLED",
          message: "Enable QuantZen MPIN protection policy before protected MPIN enrollment."
        })
      }
      throw error
    }
  })

  app.post("/api/demo/attack/grover-mpin/:customerId", async (request, reply) => {
    const requestId = String(request.id)
    if (!env.ENABLE_DEMO_ATTACK || env.NODE_ENV === "production") {
      return reply.status(404).send({
        request_id: requestId,
        code: "DEMO_ATTACK_DISABLED",
        message: "Demo attack route is disabled"
      })
    }

    const customerId = customerIdSchema.safeParse((request.params as { customerId?: string }).customerId)
    if (!customerId.success) {
      return reply.status(400).send({
        request_id: requestId,
        code: "INVALID_CUSTOMER_ID",
        message: customerId.error.issues.map((issue) => issue.message).join("; ")
      })
    }

    try {
      const sourceIp = String(request.headers["x-forwarded-for"] ?? request.ip ?? "").split(",")[0].trim() || null
      const result = await attackService.runForCustomer(customerId.data, sourceIp ?? undefined)
      app.log.warn({
        event: "DEMO_ATTACK_GROVER_MPIN",
        customer_id: customerId.data,
        source_ip: sourceIp,
        success: result.success,
        request_id: requestId
      })
      return reply.send({ request_id: requestId, result })
    } catch (error) {
      if (isMissingCustomerError(error)) {
        return reply.status(404).send({
          request_id: requestId,
          code: "CUSTOMER_NOT_FOUND",
          message: "Demo customer not found"
        })
      }
      if (error instanceof Error && error.message === "VULNERABLE_MPIN_NOT_FOUND") {
        return reply.status(409).send({
          request_id: requestId,
          code: "VULNERABLE_MPIN_NOT_FOUND",
          message: "Customer does not have an active vulnerable MPIN credential"
        })
      }
      throw error
    }
  })

  app.get("/api/control/security-events/recent", async (request, reply) => {
    const limit = Number((request.query as { limit?: string }).limit ?? "20")
    const rows = await service.listRecentAttackResults(Number.isFinite(limit) ? limit : 20)
    return reply.send({
      request_id: String(request.id),
      events: rows.map((row) => ({
        id: row.id,
        type: row.attack_type,
        customerId: row.customer_id,
        status: row.success === 1 ? "success" : "blocked",
        guessedMpin: row.guessed_mpin,
        probability: row.probability,
        iterations: row.iterations,
        durationMs: row.duration_ms,
        sourceIp: row.source_ip,
        reason: row.success === 1 ? "VULNERABLE_MPIN_MATCHED" : "CUSTOMER_PROTECTED_BY_QUANTZEN_OR_NO_ACTIVE_VULNERABLE_MPIN",
        createdAt: row.created_at
      }))
    })
  })
}

function genCustomerId() {
  const suffix = Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, "0")
  return `FB-DEMO-${suffix}`
}

function isUniqueError(error: unknown) {
  return error instanceof Error && error.message.includes("UNIQUE")
}

function isMissingCustomerError(error: unknown) {
  return error instanceof Error && error.message === "CUSTOMER_NOT_FOUND"
}
