import { z } from "zod";
import type { DeploymentEnvironment } from "../types/service-registry";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  MIDDLEWARE_PORT: z.coerce.number().int().positive().default(4001),
  PAYMENT_SERVICE_URL: z.string().url().default("http://payment-service:4010"),
  REDIS_URL: z
    .string({
      required_error: "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL in .env, for example redis://redis:6379"
    })
    .min(1, "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL in .env, for example redis://redis:6379"),
  QZ_LOCAL_SIGNING_SECRET: z
    .string({
      required_error:
        "[ERROR] QZ_LOCAL_SIGNING_SECRET not set.\n[ACTION] Set QZ_LOCAL_SIGNING_SECRET in .env to a shared signing key"
    })
    .min(
      1,
      "[ERROR] QZ_LOCAL_SIGNING_SECRET not set.\n[ACTION] Set QZ_LOCAL_SIGNING_SECRET in .env to a shared signing key"
    ),
  QZ_ADMIN_API_KEY: z
    .string({
      required_error:
        "[ERROR] QZ_ADMIN_API_KEY not set.\n[ACTION] Set QZ_ADMIN_API_KEY in .env for policy management access"
    })
    .min(
      1,
      "[ERROR] QZ_ADMIN_API_KEY not set.\n[ACTION] Set QZ_ADMIN_API_KEY in .env for policy management access"
    ),
  QZ_INTERNAL_ENFORCEMENT_TOKEN: z
    .string({
      required_error:
        "[ERROR] QZ_INTERNAL_ENFORCEMENT_TOKEN not set.\n[ACTION] Set QZ_INTERNAL_ENFORCEMENT_TOKEN in .env so Kong plugin can call /internal/enforce securely"
    })
    .min(
      1,
      "[ERROR] QZ_INTERNAL_ENFORCEMENT_TOKEN not set.\n[ACTION] Set QZ_INTERNAL_ENFORCEMENT_TOKEN in .env so Kong plugin can call /internal/enforce securely"
    ),
  QZ_TIMESTAMP_SKEW_MS: z.coerce.number().int().positive().default(5000),
  QZ_NONCE_TTL_SECONDS: z.coerce.number().int().positive().default(30),
  QZ_POLICY_CONFIG_PATH: z.string().default("/app/config/policies.json"),
  QZ_POLICY_HISTORY_PATH: z.string().default("/app/config/policy-history.json"),
  QZ_SERVICE_REGISTRY_PATH: z.string().default("/app/config/services.json"),
  QZ_KEY_REGISTRY_PATH: z.string().default("/app/config/key-registry.json"),
  QZ_IDENTITY_REGISTRY_PATH: z.string().default("/app/config/identities.json"),
  QZ_DEVICE_REGISTRY_PATH: z.string().default("/app/config/devices.json"),
  QZ_RSA_PRIVATE_KEY_PATH: z.string().default("/app/config/keys/rsa-private.pem"),
  QZ_RSA_PUBLIC_KEY_PATH: z.string().default("/app/config/keys/rsa-public.pem"),
  QZ_ML_DSA_ENABLED: z.coerce.boolean().default(true),
  QZ_ML_DSA_SEED_B64URL: z.string().optional(),
  QZ_ENVIRONMENT: z.enum(["local", "uat", "prod"]).default("local"),
  QZ_DEMO_MODE: z.coerce.boolean().default(false)
});

export type AppEnv = z.infer<typeof envSchema>;
export type RuntimeEnvironment = DeploymentEnvironment;

export function loadEnv(input: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join("\n");
    throw new Error(`[ERROR] Invalid environment configuration:\n${details}\n[ACTION] Fix the above variables and restart.`);
  }
  return parsed.data;
}
