import { zeroize } from '@quantzen/shared-crypto';
import type { SessionKeyRecord } from '@quantzen/shared-types';

interface SessionStoreConfig {
  maxKeys: number;
  maxRequestsPerKey: number;
  maxAgeMs: number;
}

export class SessionKeyStore {
  private readonly records = new Map<string, SessionKeyRecord>();

  public constructor(private readonly cfg: SessionStoreConfig) {}

  public put(keyVersion: string, keyBytes: Uint8Array): void {
    const existing = this.records.get(keyVersion);
    if (existing) {
      zeroize(existing.keyBytes);
    }
    this.records.set(keyVersion, {
      keyVersion,
      keyBytes,
      createdAtMs: Date.now(),
      requestCount: 0
    });
    this.evict();
  }

  public get(keyVersion: string): Uint8Array | null {
    const rec = this.records.get(keyVersion);
    if (!rec) {
      return null;
    }
    rec.requestCount += 1;
    const expiredByAge = Date.now() - rec.createdAtMs > this.cfg.maxAgeMs;
    const expiredByRequests = rec.requestCount > this.cfg.maxRequestsPerKey;
    if (expiredByAge || expiredByRequests) {
      this.remove(keyVersion);
      return null;
    }
    return rec.keyBytes;
  }

  public remove(keyVersion: string): void {
    const rec = this.records.get(keyVersion);
    if (!rec) {
      return;
    }
    zeroize(rec.keyBytes);
    this.records.delete(keyVersion);
  }

  public clear(): void {
    for (const [k] of this.records) {
      this.remove(k);
    }
  }

  public size(): number {
    return this.records.size;
  }

  private evict(): void {
    const entries = [...this.records.entries()].sort((a, b) => a[1].createdAtMs - b[1].createdAtMs);
    while (entries.length > this.cfg.maxKeys) {
      const victim = entries.shift();
      if (!victim) {
        break;
      }
      this.remove(victim[0]);
    }
  }
}
