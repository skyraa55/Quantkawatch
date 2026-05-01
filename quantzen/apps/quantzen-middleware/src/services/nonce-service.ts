import type Redis from "ioredis";
import type { NonceStatus } from "../types/audit";

export class NonceService {
  constructor(
    private readonly redis: Pick<Redis, "set">,
    private readonly ttlSeconds: number
  ) {}

  async markIfFresh(nonce: string): Promise<NonceStatus> {
    try {
      const result = await this.redis.set(`qz:nonce:${nonce}`, "1", "EX", this.ttlSeconds, "NX");
      return result === "OK" ? "fresh" : "replay";
    } catch {
      return "error";
    }
  }
}
