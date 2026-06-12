export interface Signer {
  sign(payloadHash: Uint8Array, requestId: string): Promise<Uint8Array>;
}

export interface Verifier {
  verify(payloadHash: Uint8Array, signature: Uint8Array): Promise<boolean>;
}

export interface RandomSource {
  randomBytes(length: number): Promise<Uint8Array>;
}

export interface ReplayNonceStore {
  checkAndStore(nonce: string, ttlSeconds: number): Promise<boolean>;
  health(): Promise<{ ok: boolean; provider: string }>;
}
