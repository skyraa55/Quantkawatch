import { deriveSessionKey, fromBase64Url, toBase64Url } from '@quantzen/shared-crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../index.js';
import { AppError } from '../lib/errors.js';

const handshakeSchema = z.object({
  ciphertextB64Url: z.string().min(1),
  saltB64Url: z.string().min(1),
  clientSessionId: z.string().min(1).max(120)
});

const signSchema = z.object({
  payloadHashB64Url: z.string().min(1)
});

export const registerRoutes = async (app: FastifyInstance, ctx: AppContext): Promise<void> => {
  const signRateBuckets = new Map<string, number[]>();
  const isSignRateLimited = (ip: string): boolean => {
    const now = Date.now();
    const bucket = signRateBuckets.get(ip) ?? [];
    const fresh = bucket.filter((ts) => now - ts < 60_000);
    if (fresh.length >= 1000) {
      signRateBuckets.set(ip, fresh);
      return true;
    }
    fresh.push(now);
    signRateBuckets.set(ip, fresh);
    return false;
  };

  app.get('/api/health', async () => {
    const replay = await ctx.replayStore.health();
    return {
      ok: true,
      dependencies: {
        replay,
        kmsMode: ctx.kmsMode,
        sessionKeysLoaded: ctx.sessionStore.size() > 0
      }
    };
  });

  app.get('/api/kyber-public-key', async () => ctx.kyber.getPublicKey());

  app.post('/api/kyber-handshake', async (request, reply) => {
    const parsed = handshakeSchema.parse(request.body);
    const sharedSecret = await ctx.kyber.decapsulate(parsed.ciphertextB64Url);
    const key = deriveSessionKey(sharedSecret, fromBase64Url(parsed.saltB64Url));
    const keyVersion = ctx.kyber.getPublicKey().keyVersion;
    ctx.sessionStore.put(keyVersion, key);
    ctx.audit.event('kyber_handshake', { keyVersion, clientSessionId: parsed.clientSessionId });
    return reply.send({ ok: true, keyVersion });
  });

  app.post('/api/kyber-rotate', async (request, reply) => {
    const parsed = handshakeSchema.parse(request.body);
    const sharedSecret = await ctx.kyber.decapsulate(parsed.ciphertextB64Url);
    const key = deriveSessionKey(sharedSecret, fromBase64Url(parsed.saltB64Url));
    const keyVersion = ctx.kyber.bumpVersion();
    ctx.sessionStore.put(keyVersion, key);
    ctx.audit.event('kyber_rotate', { keyVersion, clientSessionId: parsed.clientSessionId });
    return reply.send({ ok: true, keyVersion });
  });

  app.post('/api/sign', async (request, reply) => {
    if (isSignRateLimited(request.ip)) {
      throw new AppError(429, 'RATE_LIMITED', 'Rate limit exceeded');
    }
    const requestId = request.headers['x-request-id'];
    if (typeof requestId !== 'string' || requestId.length < 8) {
      throw new AppError(400, 'REQUEST_ID_REQUIRED', 'Missing x-request-id header');
    }
    const parsed = signSchema.parse(request.body);
    const payloadHash = fromBase64Url(parsed.payloadHashB64Url);
    const signature = await ctx.signer.sign(payloadHash, requestId);
    return reply.send({
      signatureB64Url: toBase64Url(signature),
      keyVersion: ctx.signingKeyVersion
    });
  });

  app.post('/api/echo', { preHandler: ctx.requestCryptoMiddleware }, async (request) => {
    const body = (request as typeof request & { decryptedBody: unknown }).decryptedBody;
    return { ok: true, body };
  });
};
