import { buildCanonicalPayload } from './canonical.js';
import { hashSha3_256 } from './hash.js';

export const canonicalVector = {
  method: 'POST',
  url: '/api/echo',
  timestamp: '1700000000000',
  nonce: 'abc123',
  keyVersion: 'k1',
  bodyB64Url: 'AQID'
};

export const canonicalVectorHash = hashSha3_256(buildCanonicalPayload(canonicalVector));
