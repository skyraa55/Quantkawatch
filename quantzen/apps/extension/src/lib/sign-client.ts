import { toBase64Url } from '@quantzen/shared-crypto';
import type { ExtensionConfig } from './types.js';

export class SignClient {
  public constructor(private readonly config: ExtensionConfig) {}

  public async sign(hash: Uint8Array, requestId: string): Promise<string> {
    const response = await fetch(`${this.config.apiBaseUrl}/api/sign`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-request-id': requestId
      },
      body: JSON.stringify({ payloadHashB64Url: toBase64Url(hash) })
    });
    if (!response.ok) {
      throw new Error(`Sign failed with ${response.status}`);
    }
    const out = (await response.json()) as { signatureB64Url: string };
    return out.signatureB64Url;
  }
}
