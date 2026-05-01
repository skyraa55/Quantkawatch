import { randomUUID } from 'crypto';
import { writeFileSync } from 'fs';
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

const baseUrl = process.env.BENCH_BASE_URL ?? 'http://localhost:3000';
const durationMs = Number(process.env.BENCH_DURATION_MS ?? 60000);
const concurrency = Number(process.env.BENCH_CONCURRENCY ?? 100);

const percentile = (arr, p) => {
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.floor((p / 100) * sorted.length);
  return sorted[Math.min(idx, sorted.length - 1)] ?? 0;
};

const handshake = async () => {
  const pub = await fetch(`${baseUrl}/api/kyber-public-key`).then((r) => r.json());
  const publicKey = fromBase64Url(pub.publicKeyB64Url);
  const enc = await kyberEncapsulate(publicKey);
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const key = deriveSessionKey(enc.sharedSecret, salt);
  const hs = await fetch(`${baseUrl}/api/kyber-handshake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      ciphertextB64Url: toBase64Url(enc.cipherText),
      saltB64Url: toBase64Url(salt),
      clientSessionId: randomUUID()
    })
  }).then((r) => r.json());

  return { keyVersion: hs.keyVersion, key };
};

const sign = async (hash) => {
  const res = await fetch(`${baseUrl}/api/sign`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-request-id': randomUUID() },
    body: JSON.stringify({ payloadHashB64Url: toBase64Url(hash) })
  });
  const json = await res.json();
  return json.signatureB64Url;
};

const sendOne = async (state, idx, valid) => {
  const method = 'POST';
  const url = '/api/echo';
  const timestamp = Date.now().toString();
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  nonce[0] = idx % 256;
  const bodyObj = { i: idx };
  const aad = utf8(`${method}|${url}|${timestamp}`);
  const cipher = encryptBody(state.key, nonce, aad, utf8(JSON.stringify(bodyObj)));
  const nonceB64 = toBase64Url(nonce);
  const bodyB64 = toBase64Url(cipher);
  const hash = hashSha3_256(
    buildCanonicalPayload({ method, url, timestamp, nonce: nonceB64, keyVersion: state.keyVersion, bodyB64Url: bodyB64 })
  );

  const signature = valid ? await sign(hash) : 'AAAA';

  const t0 = performance.now();
  const res = await fetch(`${baseUrl}${url}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-quantzen-signature': signature,
      'x-quantzen-body': bodyB64,
      'x-quantzen-nonce': nonceB64,
      'x-quantzen-timestamp': timestamp,
      'x-quantzen-keyversion': state.keyVersion
    },
    body: '{}'
  });
  const t1 = performance.now();
  return { ms: t1 - t0, status: res.status };
};

const run = async () => {
  const state = await handshake();
  const validLatencies = [];
  const invalidLatencies = [];
  const stopAt = Date.now() + durationMs;
  let i = 0;

  const workers = Array.from({ length: concurrency }).map(async () => {
    while (Date.now() < stopAt) {
      const valid = i % 10 !== 0;
      i += 1;
      const out = await sendOne(state, i, valid);
      if (valid) validLatencies.push(out.ms);
      else invalidLatencies.push(out.ms);
    }
  });

  await Promise.all(workers);

  const report = {
    runAt: new Date().toISOString(),
    baseUrl,
    concurrency,
    durationMs,
    valid: {
      count: validLatencies.length,
      p50: percentile(validLatencies, 50),
      p95: percentile(validLatencies, 95),
      p99: percentile(validLatencies, 99)
    },
    invalid: {
      count: invalidLatencies.length,
      p50: percentile(invalidLatencies, 50),
      p95: percentile(invalidLatencies, 95),
      p99: percentile(invalidLatencies, 99)
    },
    timingVarianceMs: Math.abs(percentile(validLatencies, 95) - percentile(invalidLatencies, 95))
  };

  writeFileSync('docs/benchmark-artifacts.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
