import { deriveSessionKey, fromBase64Url, kyberEncapsulate, toBase64Url } from '@quantzen/shared-crypto';
import type { ExtensionConfig } from './types.js';

interface KyberPublicKeyResponse {
  publicKeyB64Url: string;
  keyVersion: string;
}

export class HandshakeClient {
  public constructor(private readonly config: ExtensionConfig) {}

  public async performHandshake(clientSessionId: string): Promise<{ keyVersion: string; keyBytes: Uint8Array }> {
    const pub = await fetch(`${this.config.apiBaseUrl}/api/kyber-public-key`).then((r) =>
      r.json()
    ) as KyberPublicKeyResponse;

    const publicKey = fromBase64Url(pub.publicKeyB64Url);
    const enc = await kyberEncapsulate(publicKey);
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const sessionKey = deriveSessionKey(enc.sharedSecret, salt);

    await fetch(`${this.config.apiBaseUrl}/api/kyber-handshake`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ciphertextB64Url: toBase64Url(enc.cipherText),
        saltB64Url: toBase64Url(salt),
        clientSessionId
      })
    });

    return { keyVersion: pub.keyVersion, keyBytes: sessionKey };
  }
}
