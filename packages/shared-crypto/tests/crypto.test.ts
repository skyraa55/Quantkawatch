import { describe, expect, it } from 'vitest';
import {
  buildCanonicalPayload,
  decryptBody,
  deriveSessionKey,
  encryptBody,
  hashSha3_256,
  kyberDecapsulate,
  kyberEncapsulate,
  kyberKeygen
} from '../src/index.js';

describe('kyber ml-kem-768', () => {
  it('encapsulate/decapsulate shared secret equality', async () => {
    const kp = await kyberKeygen();
    const enc = await kyberEncapsulate(kp.publicKey);
    const dec = await kyberDecapsulate(enc.cipherText, kp.secretKey);
    expect(Buffer.from(dec)).toEqual(Buffer.from(enc.sharedSecret));
    expect(enc.cipherText.length).toBeGreaterThan(1000);
  });
});

describe('hkdf-sha256', () => {
  it('derives stable key', () => {
    const shared = new Uint8Array(32).fill(3);
    const salt = new Uint8Array(32).fill(9);
    const k1 = deriveSessionKey(shared, salt);
    const k2 = deriveSessionKey(shared, salt);
    expect(Buffer.from(k1)).toEqual(Buffer.from(k2));
    expect(k1.length).toBe(32);
  });
});

describe('chacha20poly1305', () => {
  it('round trips and fails on tamper', () => {
    const key = new Uint8Array(32).fill(1);
    const nonce = new Uint8Array(12).fill(2);
    const aad = new TextEncoder().encode('POST:/api/echo:1700');
    const plaintext = new TextEncoder().encode('{"ok":true}');

    const ct = encryptBody(key, nonce, aad, plaintext);
    const pt = decryptBody(key, nonce, aad, ct);
    expect(Buffer.from(pt)).toEqual(Buffer.from(plaintext));

    const tamperedAad = new TextEncoder().encode('GET:/api/echo:1700');
    expect(() => decryptBody(key, nonce, tamperedAad, ct)).toThrow();

    const tamperedCt = ct.slice();
    tamperedCt[0] ^= 0xff;
    expect(() => decryptBody(key, nonce, aad, tamperedCt)).toThrow();
  });
});

describe('canonical payload', () => {
  it('is deterministic and ambiguity resistant', () => {
    const a = buildCanonicalPayload({
      method: 'POST',
      url: '/a',
      timestamp: '1',
      nonce: '2',
      keyVersion: '3',
      bodyB64Url: '4'
    });
    const b = buildCanonicalPayload({
      method: 'POST',
      url: '/a',
      timestamp: '1',
      nonce: '2',
      keyVersion: '3',
      bodyB64Url: '4'
    });
    const c = buildCanonicalPayload({
      method: 'POST',
      url: '/a1',
      timestamp: '1',
      nonce: '2',
      keyVersion: '3',
      bodyB64Url: '4'
    });
    expect(Buffer.from(a)).toEqual(Buffer.from(b));
    expect(Buffer.from(a)).not.toEqual(Buffer.from(c));
    expect(hashSha3_256(a).length).toBe(32);
  });
});
