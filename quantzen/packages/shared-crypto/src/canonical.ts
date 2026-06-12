import type { CanonicalPayloadInput } from '@quantzen/shared-types';
import { CANONICAL_VERSION } from './constants.js';
import { utf8 } from './encoding.js';

const u32 = (n: number): Uint8Array => {
  const buf = new Uint8Array(4);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, n, false);
  return buf;
};

const part = (value: string): Uint8Array => {
  const b = utf8(value);
  const out = new Uint8Array(4 + b.length);
  out.set(u32(b.length), 0);
  out.set(b, 4);
  return out;
};

export const buildCanonicalPayload = (input: CanonicalPayloadInput): Uint8Array => {
  const pieces = [
    new Uint8Array([CANONICAL_VERSION]),
    part(input.method.toUpperCase()),
    part(input.url),
    part(input.timestamp),
    part(input.nonce),
    part(input.keyVersion),
    part(input.bodyB64Url)
  ];
  const len = pieces.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of pieces) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
