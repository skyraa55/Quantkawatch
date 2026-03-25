export type KeyVersion = string;

export interface QuantZenHeaders {
  'x-quantzen-signature': string;
  'x-quantzen-body': string;
  'x-quantzen-nonce': string;
  'x-quantzen-timestamp': string;
  'x-quantzen-keyversion': string;
}

export interface CanonicalPayloadInput {
  method: string;
  url: string;
  timestamp: string;
  nonce: string;
  keyVersion: string;
  bodyB64Url: string;
}

export interface EncryptedRequest {
  nonce: Uint8Array;
  ciphertext: Uint8Array;
  aad: Uint8Array;
}

export interface SessionKeyRecord {
  keyVersion: KeyVersion;
  keyBytes: Uint8Array;
  createdAtMs: number;
  requestCount: number;
}

export interface SignRequest {
  payloadHashB64Url: string;
  requestId: string;
}

export interface SignResponse {
  signatureB64Url: string;
  keyVersion: string;
}

export interface DegradationEvent {
  source: 'qse' | 'kms' | 'webcrypto';
  reason: string;
  atMs: number;
}
