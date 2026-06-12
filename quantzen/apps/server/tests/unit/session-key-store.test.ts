import { describe, expect, it } from 'vitest';
import { SessionKeyStore } from '../../src/services/session-key-store.js';

describe('SessionKeyStore', () => {
  it('rotates and evicts', () => {
    const s = new SessionKeyStore({ maxKeys: 2, maxRequestsPerKey: 1000, maxAgeMs: 100000 });
    s.put('v1', new Uint8Array([1]));
    s.put('v2', new Uint8Array([2]));
    s.put('v3', new Uint8Array([3]));
    expect(s.size()).toBe(2);
    expect(s.get('v1')).toBeNull();
  });

  it('expires by request count', () => {
    const s = new SessionKeyStore({ maxKeys: 2, maxRequestsPerKey: 1, maxAgeMs: 100000 });
    s.put('v1', new Uint8Array([1, 2, 3]));
    expect(s.get('v1')).not.toBeNull();
    expect(s.get('v1')).toBeNull();
  });
});
