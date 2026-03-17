import { describe, expect, it } from 'vitest';
import { buildLoggerOptions } from '../../src/lib/logger.js';

describe('redaction utilities', () => {
  it('configures redaction fields', () => {
    const logger = buildLoggerOptions({
      NODE_ENV: 'test',
      LOG_LEVEL: 'info',
      PORT: 3000,
      MAX_BODY_BYTES: 100,
      TIMESTAMP_SKEW_MS: 1,
      NONCE_TTL_SECONDS: 1,
      SESSION_MAX_KEYS: 1,
      SESSION_MAX_REQUESTS: 1,
      SESSION_MAX_AGE_MS: 1,
      AWS_REGION: 'us-east-1',
      USE_AWS_KMS: false,
      USE_REDIS: false
    });
    expect(logger.redact).toBeDefined();
  });
});
