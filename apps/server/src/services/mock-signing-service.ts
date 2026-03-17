import { timingSafeEqual } from 'crypto';
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha2';
import type { Signer, Verifier } from '../types/deps.js';

export class MockSigningService implements Signer, Verifier {
  private readonly key = new TextEncoder().encode('quantzen-test-signing-key');

  public async sign(payloadHash: Uint8Array, _requestId: string): Promise<Uint8Array> {
    return hmac(sha256, this.key, payloadHash);
  }

  public async verify(payloadHash: Uint8Array, signature: Uint8Array): Promise<boolean> {
    const expected = await this.sign(payloadHash, 'verify');
    if (expected.length !== signature.length) {
      return false;
    }
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }
}
