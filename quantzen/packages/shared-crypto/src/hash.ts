import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha2';
import { sha3_256 } from '@noble/hashes/sha3';
import { HKDF_INFO, SESSION_KEY_BYTES } from './constants.js';

export const hashSha3_256 = (payload: Uint8Array): Uint8Array => sha3_256(payload);

export const deriveSessionKey = (sharedSecret: Uint8Array, salt: Uint8Array): Uint8Array => {
  return hkdf(sha256, sharedSecret, salt, HKDF_INFO, SESSION_KEY_BYTES);
};
