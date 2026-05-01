export const QUANTZEN_HEADERS = {
  signature: 'x-quantzen-signature',
  body: 'x-quantzen-body',
  nonce: 'x-quantzen-nonce',
  timestamp: 'x-quantzen-timestamp',
  keyVersion: 'x-quantzen-keyversion'
} as const;

export const CHACHA20_NONCE_BYTES = 12;
export const SESSION_KEY_BYTES = 32;
export const HKDF_INFO = new TextEncoder().encode('quantzen-session-v1');
export const CANONICAL_VERSION = 1;
