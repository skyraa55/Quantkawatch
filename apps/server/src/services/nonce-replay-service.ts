import { Redis } from '@upstash/redis';
import type { ReplayNonceStore } from '../types/deps.js';

export class InMemoryNonceStore implements ReplayNonceStore {
  private readonly cache = new Map<string, number>();

  public async checkAndStore(nonce: string, ttlSeconds: number): Promise<boolean> {
    const now = Date.now();
    for (const [k, until] of this.cache) {
      if (until <= now) {
        this.cache.delete(k);
      }
    }
    if (this.cache.has(nonce)) {
      return false;
    }
    this.cache.set(nonce, now + ttlSeconds * 1000);
    return true;
  }

  public async health(): Promise<{ ok: boolean; provider: string }> {
    return { ok: true, provider: 'memory' };
  }
}

export class UpstashNonceStore implements ReplayNonceStore {
  private readonly redis: Pick<Redis, 'set' | 'ping'>;

  public constructor(url: string, token: string, redis?: Pick<Redis, 'set' | 'ping'>) {
    this.redis = redis ?? new Redis({ url, token });
  }

  public async checkAndStore(nonce: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.redis.set(`nonce:${nonce}`, '1', {
      nx: true,
      ex: ttlSeconds
    });
    return result === 'OK';
  }

  public async health(): Promise<{ ok: boolean; provider: string }> {
    try {
      await this.redis.ping();
      return { ok: true, provider: 'upstash' };
    } catch {
      return { ok: false, provider: 'upstash' };
    }
  }
}
