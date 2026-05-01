import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  PORT: z.coerce.number().int().positive().default(3000),
  MAX_BODY_BYTES: z.coerce.number().int().positive().max(5_242_880).default(1_048_576),
  TIMESTAMP_SKEW_MS: z.coerce.number().int().positive().default(300_000),
  NONCE_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  SESSION_MAX_KEYS: z.coerce.number().int().positive().default(8),
  SESSION_MAX_REQUESTS: z.coerce.number().int().positive().default(1000),
  SESSION_MAX_AGE_MS: z.coerce.number().int().positive().default(3_600_000),
  REDIS_URL: z.string().optional(),
  REDIS_TOKEN: z.string().optional(),
  AWS_REGION: z.string().default('us-east-1'),
  USE_AWS_KMS: z.coerce.boolean().default(false),
  USE_REDIS: z.coerce.boolean().default(false),
  AWS_KMS_SIGNING_KEY_ID: z.string().optional(),
  AWS_KMS_VERIFY_KEY_ID: z.string().optional(),
  AWS_KMS_RANDOM_KEY_ID: z.string().optional(),
  AWS_SSM_PREFIX: z.string().optional(),
  KYBER_SEED_B64URL: z.string().optional()
});

export type EnvConfig = z.infer<typeof envSchema>;

export const loadEnv = (raw: NodeJS.ProcessEnv = process.env): EnvConfig => envSchema.parse(raw);
