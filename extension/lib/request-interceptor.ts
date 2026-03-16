import { encryptBody, toBase64Url, utf8 } from '@quantzen/shared-crypto';
import type { WrappedKeyStore } from './wrapped-key-store.js';
import type { EntropyPool } from './entropy-pool.js';
import type { CanonicalPayloadClient } from './canonical-payload-client.js';
import type { SignClient } from './sign-client.js';
import type { RotationManager } from './rotation-manager.js';

export class RequestInterceptor {
  public constructor(
    private readonly keys: WrappedKeyStore,
    private readonly entropy: EntropyPool,
    private readonly canonical: CanonicalPayloadClient,
    private readonly signClient: SignClient,
    private readonly rotation: RotationManager
  ) {}

  public async secureFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    await this.rotation.maybeRotate();
    const key = await this.keys.get();
    if (!key) {
      throw new Error('No active session key');
    }

    const nonce = await this.entropy.consume(12);
    const method = (init?.method ?? 'GET').toUpperCase();
    const url = typeof input === 'string' ? input : input.toString();
    const timestamp = Date.now().toString();
    const bodyText = init?.body ? String(init.body) : '';
    const aad = utf8(`${method}|${new URL(url).pathname}|${timestamp}`);
    const cipher = encryptBody(key.keyBytes, nonce, aad, utf8(bodyText));

    const nonceB64 = toBase64Url(nonce);
    const bodyB64 = toBase64Url(cipher);
    const hash = this.canonical.hash({
      method,
      url: new URL(url).pathname,
      timestamp,
      nonce: nonceB64,
      keyVersion: key.keyVersion,
      bodyB64Url: bodyB64
    });
    const signature = await this.signClient.sign(hash, crypto.randomUUID());

    const headers = new Headers(init?.headers);
    headers.set('x-quantzen-signature', signature);
    headers.set('x-quantzen-body', bodyB64);
    headers.set('x-quantzen-nonce', nonceB64);
    headers.set('x-quantzen-timestamp', timestamp);
    headers.set('x-quantzen-keyversion', key.keyVersion);

    return fetch(input, {
      ...init,
      method,
      body: '{}',
      headers
    });
  }
}
