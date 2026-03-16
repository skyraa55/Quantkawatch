import { sha3_256 } from '@noble/hashes/sha3';
import { openDB } from 'idb';

const TARGET_BYTES = 1024 * 1024;
const REFILL_THRESHOLD = TARGET_BYTES / 10;
const RANDOM_CHUNK_BYTES = 65_536;

export class EntropyPool {
  private readonly dbPromise = openDB('quantzen-entropy', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('pool')) {
        db.createObjectStore('pool');
      }
    }
  });

  public async bootstrap(): Promise<void> {
    const existing = await this.peek();
    if (existing.length >= TARGET_BYTES) {
      return;
    }
    const fill = await this.generate(TARGET_BYTES - existing.length);
    const next = new Uint8Array(existing.length + fill.length);
    next.set(existing, 0);
    next.set(fill, existing.length);
    await this.put(next);
  }

  public async consume(n: number): Promise<Uint8Array> {
    const existing = await this.peek();
    if (existing.length < n) {
      await this.bootstrap();
    }
    const refreshed = await this.peek();
    const out = refreshed.slice(0, n);
    const remain = refreshed.slice(n);
    await this.put(remain);
    if (remain.length < REFILL_THRESHOLD) {
      await this.bootstrap();
    }
    return out;
  }

  public async size(): Promise<number> {
    const p = await this.peek();
    return p.length;
  }

  public validate(bytes: Uint8Array): boolean {
    return bytes.length > 0;
  }

  private async generate(n: number): Promise<Uint8Array> {
    const fillRandom = (size: number): Uint8Array => {
      const out = new Uint8Array(size);
      for (let i = 0; i < size; i += RANDOM_CHUNK_BYTES) {
        const len = Math.min(RANDOM_CHUNK_BYTES, size - i);
        out.set(crypto.getRandomValues(new Uint8Array(len)), i);
      }
      return out;
    };

    const a = fillRandom(n);
    const b = fillRandom(n);
    const mixed = new Uint8Array(n);
    for (let i = 0; i < n; i += 32) {
      const chunk = new Uint8Array(64);
      chunk.set(a.slice(i, i + 32), 0);
      chunk.set(b.slice(i, i + 32), 32);
      mixed.set(sha3_256(chunk).slice(0, Math.min(32, n - i)), i);
    }
    return mixed;
  }

  private async peek(): Promise<Uint8Array> {
    const db = await this.dbPromise;
    const raw = (await db.get('pool', 'bytes')) as ArrayBuffer | undefined;
    return raw ? new Uint8Array(raw) : new Uint8Array();
  }

  private async put(bytes: Uint8Array): Promise<void> {
    const db = await this.dbPromise;
    await db.put('pool', bytes.buffer, 'bytes');
  }
}
