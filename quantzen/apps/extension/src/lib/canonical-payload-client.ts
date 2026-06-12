import { buildCanonicalPayload, hashSha3_256 } from '@quantzen/shared-crypto';

export class CanonicalPayloadClient {
  public hash(input: {
    method: string;
    url: string;
    timestamp: string;
    nonce: string;
    keyVersion: string;
    bodyB64Url: string;
  }): Uint8Array {
    return hashSha3_256(buildCanonicalPayload(input));
  }
}
