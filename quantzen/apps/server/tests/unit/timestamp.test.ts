import { describe, expect, it } from 'vitest';
import { validateTimestampSkew } from '../../src/lib/timestamp.js';

describe('timestamp validator', () => {
  it('exact boundaries', () => {
    const now = 1000;
    expect(validateTimestampSkew(1000 + 300000, now, 300000)).toBe(true);
    expect(validateTimestampSkew(1000 - 300000, now, 300000)).toBe(true);
    expect(validateTimestampSkew(1000 + 300001, now, 300000)).toBe(false);
  });
});
