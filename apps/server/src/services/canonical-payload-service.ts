import type { CanonicalPayloadInput } from '@quantzen/shared-types';
import { buildCanonicalPayload, hashSha3_256 } from '@quantzen/shared-crypto';

export class CanonicalPayloadService {
  public hash(input: CanonicalPayloadInput): Uint8Array {
    const canonical = buildCanonicalPayload(input);
    return hashSha3_256(canonical);
  }
}
