import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { webcrypto } from 'crypto';
import { EntropyPool } from '../src/lib/entropy-pool.js';

describe('EntropyPool', () => {
  beforeEach(async () => {
    // Vitest node env needs explicit WebCrypto shim.
    (globalThis as { crypto?: Crypto }).crypto = webcrypto as unknown as Crypto;
    indexedDB.deleteDatabase('quantzen-entropy');
  });

  it('consume/refill with internal randomness', async () => {
    const pool = new EntropyPool();

    await pool.bootstrap();
    const start = await pool.size();
    expect(start).toBeGreaterThan(500000);

    const consumed = await pool.consume(128);
    expect(consumed.length).toBe(128);
    expect(pool.validate(consumed)).toBe(true);
  });
});
