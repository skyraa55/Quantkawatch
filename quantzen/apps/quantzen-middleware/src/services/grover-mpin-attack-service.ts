import { createHash } from "node:crypto"
import { DemoCustomerService } from "./demo-customer-service"

type RunAttackResult = {
  customerId: string
  targetMpinMasked: string
  guessedMpin: string | null
  success: boolean
  probability: number
  iterations: number
  startedAt: string
  completedAt: string
  durationMs: number
  environment: "simulator"
  notes: string
}

export class GroverMpinAttackService {
  constructor(private readonly customers: DemoCustomerService) {}

  async runForCustomer(customerId: string, sourceIp?: string): Promise<RunAttackResult> {
    const startedAtIso = new Date().toISOString()
    const startedAtMs = Date.now()

    const status = await this.customers.getCustomerStatus(customerId)
    const protectionEnabled = await this.customers.isMpinProtectionEnabled()
    if (
      protectionEnabled ||
      status.customer.mpin_status === "protected" ||
      status.customer.mpin_status === "protected_reset_required"
    ) {
      if (status.customer.mpin_status !== "protected") {
        await this.customers.markCustomerMpinResetRequired(customerId)
      }
      return this.blockAttack(customerId, startedAtIso, startedAtMs, sourceIp)
    }
    const credential = await this.customers.getActiveVulnerableCredential(customerId)
    if (!credential || credential.active !== 1 || credential.mode !== "vulnerable") {
      throw new Error("VULNERABLE_MPIN_NOT_FOUND")
    }

    // Educational Grover-style simulation for 4-digit search space (0000-9999).
    const searchSpace = 10_000
    const iterations = Math.max(1, Math.round(Math.PI / 4 * Math.sqrt(searchSpace)))

    let guessedMpin: string | null = null
    for (let candidate = 0; candidate <= 9999; candidate += 1) {
      const pin = String(candidate).padStart(4, "0")
      const hash = createHash("sha256").update(`${credential.mpin_salt}:${pin}`).digest("hex")
      if (safeEqualHex(hash, credential.mpin_hash)) {
        guessedMpin = pin
        break
      }
    }

    const completedAtMs = Date.now()
    const completedAtIso = new Date().toISOString()
    const success = Boolean(guessedMpin)
    const probability = success ? 0.99 : 0.0

    await this.customers.saveAttackResult({
      customerId,
      attackType: "GROVER_MPIN_SIMULATOR",
      guessedMpin,
      success,
      probability,
      iterations,
      durationMs: completedAtMs - startedAtMs,
      sourceIp
    })

    return {
      customerId,
      targetMpinMasked: buildMaskedMpin(guessedMpin),
      guessedMpin,
      success,
      probability,
      iterations,
      startedAt: startedAtIso,
      completedAt: completedAtIso,
      durationMs: completedAtMs - startedAtMs,
      environment: "simulator",
      notes: "educational controlled demo only"
    }
  }

  private async blockAttack(
    customerId: string,
    startedAtIso: string,
    startedAtMs: number,
    sourceIp?: string
  ): Promise<RunAttackResult> {
    const completedAtMs = Date.now()
    const completedAtIso = new Date().toISOString()
    await this.customers.saveAttackResult({
      customerId,
      attackType: "GROVER_MPIN_SIMULATOR_BLOCKED",
      guessedMpin: null,
      success: false,
      probability: 0,
      iterations: 0,
      durationMs: completedAtMs - startedAtMs,
      sourceIp
    })
    return {
      customerId,
      targetMpinMasked: "****",
      guessedMpin: null,
      success: false,
      probability: 0,
      iterations: 0,
      startedAt: startedAtIso,
      completedAt: completedAtIso,
      durationMs: completedAtMs - startedAtMs,
      environment: "simulator",
      notes: "CUSTOMER_PROTECTED_BY_QUANTZEN"
    }
  }
}

function buildMaskedMpin(pin: string | null) {
  if (!pin) return "****"
  return `**${pin.slice(-2)}`
}

function safeEqualHex(left: string, right: string) {
  if (left.length !== right.length) return false
  let diff = 0
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i)
  }
  return diff === 0
}
