import { z } from "zod";
import type { DeploymentEnvironment } from "../types/service-registry";

function nonPlaceholderSecret(name: string, action: string) {
  return z
    .string({
      required_error: `[ERROR] ${name} not set.\n[ACTION] ${action}`
    })
    .min(1, `[ERROR] ${name} not set.\n[ACTION] ${action}`)
    .refine((value) => {
      const normalized = value.trim().toLowerCase();
      return !(
        normalized.includes("replace-with") ||
        normalized.includes("__replace") ||
        normalized.includes("changeme") ||
        normalized.includes("placeholder")
      );
    }, `[ERROR] ${name} uses a placeholder value.\n[ACTION] ${action}`);
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  MIDDLEWARE_PORT: z.coerce.number().int().positive().default(4001),
  QZ_MAX_BODY_BYTES: z.coerce.number().int().positive().default(1_048_576),
  QZ_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  PAYMENT_SERVICE_URL: z.string().url().default("http://payment-service:4010"),
  QZ_UPSTREAM_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  QZ_UPSTREAM_CB_FAILURE_THRESHOLD: z.coerce.number().int().positive().default(5),
  QZ_UPSTREAM_CB_RESET_MS: z.coerce.number().int().positive().default(30000),
  REDIS_URL: z
    .string({
      required_error: "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL in .env, for example redis://redis:6379"
    })
    .min(1, "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL in .env, for example redis://redis:6379"),
  QZ_LOCAL_SIGNING_SECRET: nonPlaceholderSecret(
    "QZ_LOCAL_SIGNING_SECRET",
    "Set QZ_LOCAL_SIGNING_SECRET from AWS Secrets Manager/SSM."
  ),
  QZ_ADMIN_API_KEY: nonPlaceholderSecret("QZ_ADMIN_API_KEY", "Set QZ_ADMIN_API_KEY from AWS Secrets Manager/SSM."),
  QZ_INTERNAL_ENFORCEMENT_TOKEN: nonPlaceholderSecret(
    "QZ_INTERNAL_ENFORCEMENT_TOKEN",
    "Set QZ_INTERNAL_ENFORCEMENT_TOKEN from AWS Secrets Manager/SSM."
  ),
  QZ_RSA_PRIVATE_KEY_PEM: nonPlaceholderSecret(
    "QZ_RSA_PRIVATE_KEY_PEM",
    "Set QZ_RSA_PRIVATE_KEY_PEM from AWS Secrets Manager/SSM."
  ),
  QZ_RSA_PUBLIC_KEY_PEM: nonPlaceholderSecret(
    "QZ_RSA_PUBLIC_KEY_PEM",
    "Set QZ_RSA_PUBLIC_KEY_PEM from AWS Secrets Manager/SSM."
  ),
  QZ_TIMESTAMP_SKEW_MS: z.coerce.number().int().positive().default(5000),
  QZ_NONCE_TTL_SECONDS: z.coerce.number().int().positive().default(30),
  QZ_SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  QZ_STEP_UP_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  QZ_AUDIT_MAX_RECORDS: z.coerce.number().int().positive().default(10000),
  QZ_AUDIT_TTL_SECONDS: z.coerce.number().int().positive().default(2592000),
  QZ_POLICY_CONFIG_PATH: z.string().default("/app/config/policies.json"),
  QZ_POLICY_HISTORY_PATH: z.string().default("/app/config/policy-history.json"),
  QZ_SERVICE_REGISTRY_PATH: z.string().default("/app/config/services.json"),
  QZ_KEY_REGISTRY_PATH: z.string().default("/app/config/key-registry.json"),
  QZ_IDENTITY_REGISTRY_PATH: z.string().default("/app/config/identities.json"),
  QZ_DEVICE_REGISTRY_PATH: z.string().default("/app/config/devices.json"),
  QZ_ML_DSA_ENABLED: z.coerce.boolean().default(true),
  QZ_ML_DSA_SEED_B64URL: z.string().optional(),
  QZ_ENVIRONMENT: z.enum(["local", "uat", "prod"]).default("local"),
  DEMO_MODE: z.coerce.boolean().optional(),
  QZ_DEMO_MODE: z.coerce.boolean().optional(),
  QZ_CORS_ALLOWED_ORIGINS: z.string().default(""),
  QZ_RATE_LIMIT_IP_RPS: z.coerce.number().positive().default(25),
  QZ_RATE_LIMIT_IP_BURST: z.coerce.number().int().positive().default(50),
  QZ_RATE_LIMIT_IDENTITY_RPS: z.coerce.number().positive().default(8),
  QZ_RATE_LIMIT_IDENTITY_BURST: z.coerce.number().int().positive().default(16),
  QZ_RATE_LIMIT_EXPENSIVE_RPS: z.coerce.number().positive().default(2),
  QZ_RATE_LIMIT_EXPENSIVE_BURST: z.coerce.number().int().positive().default(4),
  QZ_RATE_LIMIT_KEY_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  QZ_REDIS_KEY_PREFIX: z.string().default("quantzen"),
  QZ_CONTROL_PLANE_PROTECTION: z.coerce.boolean().default(true),
  QZ_DEMO_CUSTOMER_DB_PATH: z.string().default("/tmp/quantzen-demo-customers.sqlite"),
  ENABLE_WEAK_MPIN_DEMO: z.coerce.boolean().default(false),
  ENABLE_DEMO_ATTACK: z.coerce.boolean().default(false)
});

export type AppEnv = z.infer<typeof envSchema> & {
  DEMO_MODE: boolean;
  QZ_DEMO_MODE: boolean;
};
export type RuntimeEnvironment = DeploymentEnvironment;

export function loadEnv(input: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join("\n");
    throw new Error(`[ERROR] Invalid environment configuration:\n${details}\n[ACTION] Fix the above variables and restart.`);
  }

  const demoMode = parsed.data.DEMO_MODE ?? parsed.data.QZ_DEMO_MODE ?? false;
  if (parsed.data.NODE_ENV === "production" && demoMode) {
    throw new Error("[ERROR] DEMO_MODE cannot be true in production.\n[ACTION] Set DEMO_MODE=false for production.");
  }

  if (parsed.data.NODE_ENV === "production" && !parsed.data.QZ_CORS_ALLOWED_ORIGINS.trim()) {
    throw new Error(
      "[ERROR] QZ_CORS_ALLOWED_ORIGINS must be set in production.\n[ACTION] Set explicit trusted origins for control plane."
    );
  }

  return {
    ...parsed.data,
    DEMO_MODE: demoMode,
    QZ_DEMO_MODE: demoMode
  };
}
