import type Redis from "ioredis";

export type RateLimitConfig = {
  tokensPerSecond: number;
  burst: number;
};

export class TokenBucketLimiter {
  constructor(
    private readonly redis: Redis,
    private readonly options: {
      keyPrefix?: string;
      keyTtlSeconds?: number;
    } = {}
  ) {}

  private get keyPrefix(): string {
    return this.options.keyPrefix ?? "quantzen:rate-limit";
  }

  private get keyTtlSeconds(): number {
    return this.options.keyTtlSeconds ?? 600;
  }

  async consume(key: string, config: RateLimitConfig): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
    const now = Date.now();
    const stateKey = `${this.keyPrefix}:${key}`;
    const ttlSeconds = Math.max(Math.ceil(config.burst / Math.max(config.tokensPerSecond, 0.1)) * 2, this.keyTtlSeconds, 60);

    const script = `
      local key = KEYS[1]
      local now = tonumber(ARGV[1])
      local refill = tonumber(ARGV[2])
      local burst = tonumber(ARGV[3])
      local ttl = tonumber(ARGV[4])
      local data = redis.call('HMGET', key, 'tokens', 'updatedAtMs')
      local tokens = tonumber(data[1])
      local updatedAtMs = tonumber(data[2])
      if tokens == nil then
        tokens = burst
        updatedAtMs = now
      end
      local elapsed = math.max((now - updatedAtMs) / 1000, 0)
      tokens = math.min(burst, tokens + elapsed * refill)
      local allowed = 0
      local retryAfterSeconds = 0
      if tokens < 1 then
        allowed = 0
        retryAfterSeconds = math.max(math.ceil((1 - tokens) / refill), 1)
      else
        tokens = tokens - 1
        allowed = 1
      end
      redis.call('HMSET', key, 'tokens', tokens, 'updatedAtMs', now)
      redis.call('EXPIRE', key, ttl)
      return { allowed, retryAfterSeconds }
    `;

    const result = (await this.redis.eval(
      script,
      1,
      stateKey,
      String(now),
      String(config.tokensPerSecond),
      String(config.burst),
      String(ttlSeconds)
    )) as [number, number];

    return {
      allowed: Number(result[0]) === 1,
      retryAfterSeconds: Number(result[1] ?? 0)
    };
  }
}

export class CircuitBreaker {
  private failureCount = 0;
  private openUntilMs = 0;

  constructor(
    private readonly failureThreshold: number,
    private readonly resetTimeoutMs: number
  ) {}

  allowRequest(): boolean {
    return Date.now() >= this.openUntilMs;
  }

  onSuccess(): void {
    this.failureCount = 0;
    this.openUntilMs = 0;
  }

  onFailure(): void {
    const now = Date.now();
    if (now < this.openUntilMs) {
      return;
    }

    this.failureCount += 1;
    if (this.failureCount >= this.failureThreshold) {
      this.openUntilMs = now + this.resetTimeoutMs;
      this.failureCount = 0;
    }
  }

  snapshot(): { state: "open" | "closed"; retryAfterMs: number } {
    const now = Date.now();
    if (now >= this.openUntilMs) {
      return { state: "closed", retryAfterMs: 0 };
    }
    return { state: "open", retryAfterMs: this.openUntilMs - now };
  }
}

export async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}
