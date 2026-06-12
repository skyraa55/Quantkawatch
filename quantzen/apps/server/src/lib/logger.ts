import type { EnvConfig } from '../config/env.js';

export const buildLoggerOptions = (env: EnvConfig) => {
  return {
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        '*.keyBytes',
        '*.sharedSecret',
        '*.nonce',
        '*.ciphertext',
        '*.signature',
        '*.payloadHash',
        '*.secretKey',
        '*.publicKey'
      ],
      remove: true
    }
  };
};
