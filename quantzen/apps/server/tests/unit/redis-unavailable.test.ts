import { describe, expect, it } from 'vitest';
import { UpstashNonceStore } from '../../src/services/nonce-replay-service.js';

describe('Redis unavailable path', () => {
  it('health reports false when ping fails', async () => {
    const store = new UpstashNonceStore('https://example.com', 'token', {
      set: async () => 'OK',
      ping: async () => {
        throw new Error('down');
      }
    });

    await expect(store.health()).resolves.toEqual({ ok: false, provider: 'upstash' });
  });
});
