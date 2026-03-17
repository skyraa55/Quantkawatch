import { describe, expect, it } from 'vitest';
import { InMemoryNonceStore } from '../../src/services/nonce-replay-service.js';

describe('Nonce replay', () => {
  it('fresh pass replay fail', async () => {
    const s = new InMemoryNonceStore();
    await expect(s.checkAndStore('n1', 600)).resolves.toBe(true);
    await expect(s.checkAndStore('n1', 600)).resolves.toBe(false);
  });
});
