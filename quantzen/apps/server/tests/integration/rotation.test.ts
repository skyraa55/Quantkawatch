import { describe, beforeAll, afterAll, it, vi } from 'vitest';
import { buildServer } from '../../src/index.js';
import {
  buildCanonicalPayload,
  deriveSessionKey,
  encryptBody,
  fromBase64Url,
  hashSha3_256,
  kyberEncapsulate,
  toBase64Url,
  utf8
} from '@quantzen/shared-crypto';
import { randomBytes, randomUUID } from 'crypto';

vi.setConfig({ testTimeout: 180000, hookTimeout: 180000 });

describe('rotation flow', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.VITEST = 'true';
    app = await buildServer();
  });

  afterAll(async () => {
    await app.close();
  });

  const getPublic = async () => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/kyber-public-key' });
    const pub = JSON.parse(pubRes.body) as { publicKeyB64Url: string; keyVersion: string };
    return { publicKey: fromBase64Url(pub.publicKeyB64Url), keyVersion: pub.keyVersion };
  };

  const doHandshake = async (path: '/api/kyber-handshake' | '/api/kyber-rotate') => {
    const pub = await getPublic();
    const enc = await kyberEncapsulate(pub.publicKey);
    const salt = new Uint8Array(randomBytes(32));
    const key = deriveSessionKey(enc.sharedSecret, salt);
    const res = await app.inject({
      method: 'POST',
      url: path,
      headers: { 'content-type': 'application/json' },
      payload: {
        ciphertextB64Url: toBase64Url(enc.cipherText),
        saltB64Url: toBase64Url(salt),
        clientSessionId: randomUUID()
      }
    });
    return { key, keyVersion: (JSON.parse(res.body) as { keyVersion: string }).keyVersion };
  };

  const sign = async (hash: Uint8Array) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sign',
      headers: {
        'content-type': 'application/json',
        'x-request-id': randomUUID()
      },
      payload: { payloadHashB64Url: toBase64Url(hash) }
    });
    return (JSON.parse(res.body) as { signatureB64Url: string }).signatureB64Url;
  };

  const sendOne = async (key: Uint8Array, keyVersion: string, nonceIdx: number) => {
    const method = 'POST';
    const url = '/api/echo';
    const timestamp = Date.now().toString();
    const nonce = new Uint8Array(12);
    nonce[11] = nonceIdx;
    const aad = utf8(`${method}|${url}|${timestamp}`);
    const body = JSON.stringify({ i: nonceIdx });
    const cipher = encryptBody(key, nonce, aad, utf8(body));
    const nonceB64 = toBase64Url(nonce);
    const bodyB64 = toBase64Url(cipher);
    const hash = hashSha3_256(
      buildCanonicalPayload({ method, url, timestamp, nonce: nonceB64, keyVersion, bodyB64Url: bodyB64 })
    );
    const signature = await sign(hash);

    const res = await app.inject({
      method: 'POST',
      url,
      headers: {
        'x-quantzen-signature': signature,
        'x-quantzen-body': bodyB64,
        'x-quantzen-nonce': nonceB64,
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': keyVersion
      }
    });
    if (res.statusCode !== 200) {
      throw new Error(`Unexpected status ${res.statusCode}: ${res.body}`);
    }
  };

  it('10 requests then rotate then 10 requests', async () => {
    const first = await doHandshake('/api/kyber-handshake');
    for (let i = 0; i < 10; i += 1) {
      await sendOne(first.key, first.keyVersion, i + 1);
    }

    const second = await doHandshake('/api/kyber-rotate');
    for (let i = 0; i < 10; i += 1) {
      await sendOne(second.key, second.keyVersion, i + 20);
    }
  });
});
