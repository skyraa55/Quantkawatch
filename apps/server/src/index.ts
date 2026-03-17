import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { loadEnv } from './config/env.js';
import { registerRoutes } from './api/routes.js';
import { buildLoggerOptions } from './lib/logger.js';
import { toErrorBody } from './lib/errors.js';
import { AuditLogger } from './services/audit-logger.js';
import { CanonicalPayloadService } from './services/canonical-payload-service.js';
import { KyberKeyService } from './services/kyber-key-service.js';
import { KmsSigningService } from './services/kms-signing-service.js';
import { KmsVerificationService } from './services/kms-verification-service.js';
import { MockSigningService } from './services/mock-signing-service.js';
import { InMemoryNonceStore, UpstashNonceStore } from './services/nonce-replay-service.js';
import { SessionKeyStore } from './services/session-key-store.js';
import { buildRequestCryptoMiddleware } from './middleware/request-crypto-middleware.js';
import type { ReplayNonceStore, Signer, Verifier } from './types/deps.js';

export interface AppContext {
  signer: Signer;
  verifier: Verifier;
  replayStore: ReplayNonceStore;
  sessionStore: SessionKeyStore;
  kyber: KyberKeyService;
  requestCryptoMiddleware: ReturnType<typeof buildRequestCryptoMiddleware>;
  audit: AuditLogger;
  kmsMode: 'aws-kms' | 'mock';
  signingKeyVersion: string;
}

export const buildServer = async (): Promise<FastifyInstance> => {
  const env = loadEnv();
  const app = Fastify({ logger: buildLoggerOptions(env), bodyLimit: env.MAX_BODY_BYTES });

  const kyber = new KyberKeyService();
  await kyber.initialize(env.KYBER_SEED_B64URL);

  const sessionStore = new SessionKeyStore({
    maxKeys: env.SESSION_MAX_KEYS,
    maxRequestsPerKey: env.SESSION_MAX_REQUESTS,
    maxAgeMs: env.SESSION_MAX_AGE_MS
  });
  const canonical = new CanonicalPayloadService();

  const kmsConfigured =
    env.USE_AWS_KMS && Boolean(env.AWS_KMS_SIGNING_KEY_ID && env.AWS_KMS_VERIFY_KEY_ID);
  const signer: Signer = kmsConfigured
    ? new KmsSigningService(env.AWS_REGION, env.AWS_KMS_SIGNING_KEY_ID as string)
    : new MockSigningService();
  const verifier: Verifier = kmsConfigured
    ? new KmsVerificationService(env.AWS_REGION, env.AWS_KMS_VERIFY_KEY_ID as string)
    : new MockSigningService();

  const replayStore: ReplayNonceStore = env.USE_REDIS && env.REDIS_URL && env.REDIS_TOKEN
    ? new UpstashNonceStore(env.REDIS_URL, env.REDIS_TOKEN)
    : new InMemoryNonceStore();

  const ctx: AppContext = {
    signer,
    verifier,
    replayStore,
    sessionStore,
    kyber,
    requestCryptoMiddleware: buildRequestCryptoMiddleware({
      canonical,
      verifier,
      replay: replayStore,
      sessions: sessionStore,
      skewMs: env.TIMESTAMP_SKEW_MS,
      nonceTtlSeconds: env.NONCE_TTL_SECONDS
    }),
    audit: new AuditLogger(app.log),
    kmsMode: kmsConfigured ? 'aws-kms' : 'mock',
    signingKeyVersion: 'kms-active-v1'
  };

  app.setErrorHandler((error: unknown, _request, reply) => {
    const includeStack = env.NODE_ENV !== 'production';
    const statusCode =
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;
    reply.code(statusCode).send(toErrorBody(error, includeStack));
  });

  await registerRoutes(app, ctx);
  return app;
};

const isDirectRun = process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href;

if (isDirectRun) {
  const run = async (): Promise<void> => {
    const app = await buildServer();
    const env = loadEnv();
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
  };

  run().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  });
}
