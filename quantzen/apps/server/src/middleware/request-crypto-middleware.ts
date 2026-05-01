import { decryptBody, fromBase64Url, toBase64Url, utf8 } from '@quantzen/shared-crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { CanonicalPayloadService } from '../services/canonical-payload-service.js';
import type { SessionKeyStore } from '../services/session-key-store.js';
import type { ReplayNonceStore, Verifier } from '../types/deps.js';
import { AppError } from '../lib/errors.js';
import { validateTimestampSkew } from '../lib/timestamp.js';

const headerSchema = z.object({
  'x-quantzen-signature': z.string().min(1),
  'x-quantzen-body': z.string().min(1),
  'x-quantzen-nonce': z.string().min(1),
  'x-quantzen-timestamp': z.string().regex(/^\d+$/),
  'x-quantzen-keyversion': z.string().min(1)
});

interface MiddlewareDeps {
  canonical: CanonicalPayloadService;
  verifier: Verifier;
  replay: ReplayNonceStore;
  sessions: SessionKeyStore;
  skewMs: number;
  nonceTtlSeconds: number;
}

export const buildRequestCryptoMiddleware = (deps: MiddlewareDeps) => {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    let headers: z.infer<typeof headerSchema>;
    try {
      headers = headerSchema.parse(request.headers);
    } catch {
      throw new AppError(401, 'HEADER_INVALID', 'Missing or invalid QuantZen headers');
    }

    const timestampMs = Number(headers['x-quantzen-timestamp']);
    if (!validateTimestampSkew(timestampMs, Date.now(), deps.skewMs)) {
      throw new AppError(401, 'TIMESTAMP_INVALID', 'Timestamp skew out of bounds');
    }

    const nonceAccepted = await deps.replay.checkAndStore(headers['x-quantzen-nonce'], deps.nonceTtlSeconds);
    if (!nonceAccepted) {
      throw new AppError(409, 'REPLAY_DETECTED', 'Nonce already used');
    }

    const body = headers['x-quantzen-body'];
    const hash = deps.canonical.hash({
      method: request.method,
      url: request.url,
      timestamp: headers['x-quantzen-timestamp'],
      nonce: headers['x-quantzen-nonce'],
      keyVersion: headers['x-quantzen-keyversion'],
      bodyB64Url: body
    });

    const signature = fromBase64Url(headers['x-quantzen-signature']);
    const signatureOk = await deps.verifier.verify(hash, signature);
    if (!signatureOk) {
      throw new AppError(401, 'SIGNATURE_INVALID', 'Signature verification failed');
    }

    const key = deps.sessions.get(headers['x-quantzen-keyversion']);
    if (!key) {
      throw new AppError(401, 'SESSION_KEY_MISSING', 'Missing or expired session key');
    }

    const cipher = fromBase64Url(body);
    const nonce = fromBase64Url(headers['x-quantzen-nonce']);
    const aad = utf8(`${request.method.toUpperCase()}|${request.url}|${headers['x-quantzen-timestamp']}`);

    let plaintext: Uint8Array;
    try {
      plaintext = decryptBody(key, nonce, aad, cipher);
    } catch {
      throw new AppError(401, 'CIPHERTEXT_INVALID', 'Ciphertext validation failed');
    }

    const asText = new TextDecoder().decode(plaintext);
    const parsed = asText.length > 0 ? JSON.parse(asText) : {};
    (request as FastifyRequest & { decryptedBody: unknown }).decryptedBody = parsed;

    request.headers['x-quantzen-signature'] = toBase64Url(signature);
  };
};
