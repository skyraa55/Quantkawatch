import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { DemoCustomerService } from "../../src/services/demo-customer-service"

describe("DemoCustomerService", () => {
  let dir = ""

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "qz-demo-customer-service-"))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it("registers, stores MPIN and validates login", async () => {
    const service = new DemoCustomerService(join(dir, "demo.sqlite"))
    await service.registerCustomer({ customerId: "FB-DEMO-UNIT-001", fullName: "Unit User" })

    await service.setVulnerableMpin({ customerId: "FB-DEMO-UNIT-001", mpin: "1234" })

    await expect(service.loginVulnerable({ customerId: "FB-DEMO-UNIT-001", mpin: "1234" })).resolves.toBe(true)
    await expect(service.loginVulnerable({ customerId: "FB-DEMO-UNIT-001", mpin: "9999" })).resolves.toBe(false)

    const status = await service.getCustomerStatus("FB-DEMO-UNIT-001")
    expect(status.customer.mpin_status).toBe("vulnerable")
    expect(status.activeCredentialMode).toBe("vulnerable")

    await service.close()
  })
})
