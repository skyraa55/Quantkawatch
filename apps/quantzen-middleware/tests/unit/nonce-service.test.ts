import { describe, expect, it } from "vitest";
import Redis from "ioredis-mock";
import { NonceService } from "../../src/services/nonce-service";

describe("nonce service", () => {
  it("marks nonce as replay on second use", async () => {
    const redis = new Redis();
    const service = new NonceService(redis as never, 30);

    await expect(service.markIfFresh("nonce-1")).resolves.toBe("fresh");
    await expect(service.markIfFresh("nonce-1")).resolves.toBe("replay");
  });
});
