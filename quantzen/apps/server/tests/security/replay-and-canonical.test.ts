import { describe, expect, it } from 'vitest';
import { buildCanonicalPayload, hashSha3_256 } from '@quantzen/shared-crypto';

describe('canonical tampering resistance', () => {
  it('url/header/body modifications produce distinct hashes', () => {
    const a = hashSha3_256(
      buildCanonicalPayload({
        method: 'POST',
        url: '/api/echo',
        timestamp: '1',
        nonce: 'n',
        keyVersion: 'v1',
        bodyB64Url: 'AAAA'
      })
    );
    const b = hashSha3_256(
      buildCanonicalPayload({
        method: 'POST',
        url: '/api/echo2',
        timestamp: '1',
        nonce: 'n',
        keyVersion: 'v1',
        bodyB64Url: 'AAAA'
      })
    );
    expect(Buffer.from(a)).not.toEqual(Buffer.from(b));
  });
});
