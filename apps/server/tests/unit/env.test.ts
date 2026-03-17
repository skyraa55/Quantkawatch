import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';

describe('env validation', () => {
  it('loads defaults', () => {
    const env = loadEnv({ NODE_ENV: 'test' });
    expect(env.PORT).toBe(3000);
    expect(env.NONCE_TTL_SECONDS).toBe(600);
  });
});
