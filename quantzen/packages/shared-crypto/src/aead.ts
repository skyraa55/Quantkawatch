import { chacha20poly1305 } from '@noble/ciphers/chacha';
import { CHACHA20_NONCE_BYTES } from './constants.js';

export const encryptBody = (
  key: Uint8Array,
  nonce: Uint8Array,
  aad: Uint8Array,
  plaintext: Uint8Array
): Uint8Array => {
  if (nonce.length !== CHACHA20_NONCE_BYTES) {
    throw new Error('Nonce must be 12 bytes');
  }
  return chacha20poly1305(key, nonce, aad).encrypt(plaintext);
};

export const decryptBody = (
  key: Uint8Array,
  nonce: Uint8Array,
  aad: Uint8Array,
  ciphertext: Uint8Array
): Uint8Array => {
  if (nonce.length !== CHACHA20_NONCE_BYTES) {
    throw new Error('Nonce must be 12 bytes');
  }
  return chacha20poly1305(key, nonce, aad).decrypt(ciphertext);
};
