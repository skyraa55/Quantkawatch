import { describe, beforeAll, afterAll, expect, it, vi } from 'vitest';
import { buildServer } from '../../src/index.js';
import {
  deriveSessionKey,
  encryptBody,
  fromBase64Url,
  hashSha3_256,
  kyberEncapsulate,
  toBase64Url,
  utf8,
  buildCanonicalPayload
} from '@quantzen/shared-crypto';
import { randomBytes, randomUUID } from 'crypto';

vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 });

describe('integration flow', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.VITEST = 'true';
    app = await buildServer();
  });

  afterAll(async () => {
    await app.close();
  });

  const handshake = async (): Promise<{ keyVersion: string; key: Uint8Array }> => {
    const pubRes = await app.inject({ method: 'GET', url: '/api/kyber-public-key' });
    expect(pubRes.statusCode).toBe(200);
    const pub = JSON.parse(pubRes.body) as { publicKeyB64Url: string };
    const publicKey = fromBase64Url(pub.publicKeyB64Url);
    const enc = await kyberEncapsulate(publicKey);
    const salt = new Uint8Array(randomBytes(32));
    const key = deriveSessionKey(enc.sharedSecret, salt);

    const hs = await app.inject({
      method: 'POST',
      url: '/api/kyber-handshake',
      headers: { 'content-type': 'application/json' },
      payload: {
        ciphertextB64Url: toBase64Url(enc.cipherText),
        saltB64Url: toBase64Url(salt),
        clientSessionId: 'it-session'
      }
    });
    expect(hs.statusCode).toBe(200);
    const hsBody = JSON.parse(hs.body) as { keyVersion: string };
    return { keyVersion: hsBody.keyVersion, key };
  };

  const sign = async (hash: Uint8Array): Promise<string> => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/sign',
      headers: {
        'content-type': 'application/json',
        'x-request-id': randomUUID()
      },
      payload: { payloadHashB64Url: toBase64Url(hash) }
    });
    expect(res.statusCode).toBe(200);
    return (JSON.parse(res.body) as { signatureB64Url: string }).signatureB64Url;
  };

  it('full handshake and encrypted echo', async () => {
    const h = await handshake();
    const bodyObj = { ok: true, n: 1 };
    const method = 'POST';
    const url = '/api/echo';
    const timestamp = Date.now().toString();
    const nonce = new Uint8Array(randomBytes(12));
    const aad = utf8(`${method}|${url}|${timestamp}`);
    const cipher = encryptBody(h.key, nonce, aad, utf8(JSON.stringify(bodyObj)));
    const nonceB64 = toBase64Url(nonce);
    const bodyB64 = toBase64Url(cipher);
    const hash = hashSha3_256(
      buildCanonicalPayload({
        method,
        url,
        timestamp,
        nonce: nonceB64,
        keyVersion: h.keyVersion,
        bodyB64Url: bodyB64
      })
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
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(res.statusCode).toBe(200);
    expect((JSON.parse(res.body) as { body: unknown }).body).toEqual(bodyObj);
  });

  it('replay nonce returns 409', async () => {
    const h = await handshake();
    const method = 'POST';
    const url = '/api/echo';
    const timestamp = Date.now().toString();
    const nonce = new Uint8Array(randomBytes(12));
    const aad = utf8(`${method}|${url}|${timestamp}`);
    const cipher = encryptBody(h.key, nonce, aad, utf8('{}'));
    const nonceB64 = toBase64Url(nonce);
    const bodyB64 = toBase64Url(cipher);
    const hash = hashSha3_256(
      buildCanonicalPayload({ method, url, timestamp, nonce: nonceB64, keyVersion: h.keyVersion, bodyB64Url: bodyB64 })
    );
    const signature = await sign(hash);

    const first = await app.inject({
      method: 'POST',
      url,
      headers: {
        'x-quantzen-signature': signature,
        'x-quantzen-body': bodyB64,
        'x-quantzen-nonce': nonceB64,
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(first.statusCode).toBe(200);

    const second = await app.inject({
      method: 'POST',
      url,
      headers: {
        'x-quantzen-signature': signature,
        'x-quantzen-body': bodyB64,
        'x-quantzen-nonce': nonceB64,
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(second.statusCode).toBe(409);
  });

  it('tampered body returns 401', async () => {
    const h = await handshake();
    const method = 'POST';
    const url = '/api/echo';
    const timestamp = Date.now().toString();
    const nonce = new Uint8Array(randomBytes(12));
    const aad = utf8(`${method}|${url}|${timestamp}`);
    const cipher = encryptBody(h.key, nonce, aad, utf8('{}'));
    const nonceB64 = toBase64Url(nonce);
    const bodyB64 = toBase64Url(cipher);
    const hash = hashSha3_256(
      buildCanonicalPayload({ method, url, timestamp, nonce: nonceB64, keyVersion: h.keyVersion, bodyB64Url: bodyB64 })
    );
    const signature = await sign(hash);

    const tampered = bodyB64.slice(0, -1) + (bodyB64.endsWith('A') ? 'B' : 'A');

    const res = await app.inject({
      method: 'POST',
      url,
      headers: {
        'x-quantzen-signature': signature,
        'x-quantzen-body': tampered,
        'x-quantzen-nonce': nonceB64,
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(res.statusCode).toBe(401);
  });

  it('invalid signature => 401', async () => {
    const h = await handshake();
    const url = '/api/echo';
    const timestamp = Date.now().toString();
    const nonceB64 = toBase64Url(new Uint8Array(randomBytes(12)));
    const res = await app.inject({
      method: 'POST',
      url,
      headers: {
        'x-quantzen-signature': 'AAAA',
        'x-quantzen-body': 'AAAA',
        'x-quantzen-nonce': nonceB64,
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(res.statusCode).toBe(401);
  });

  it('missing required header => 401', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/echo' });
    expect(res.statusCode).toBe(401);
  });

  it('timestamp out of skew => 401', async () => {
    const h = await handshake();
    const timestamp = (Date.now() - 10 * 60 * 1000).toString();
    const res = await app.inject({
      method: 'POST',
      url: '/api/echo',
      headers: {
        'x-quantzen-signature': 'AAAA',
        'x-quantzen-body': 'AAAA',
        'x-quantzen-nonce': toBase64Url(new Uint8Array(randomBytes(12))),
        'x-quantzen-timestamp': timestamp,
        'x-quantzen-keyversion': h.keyVersion
      }
    });
    expect(res.statusCode).toBe(401);
  });
});
