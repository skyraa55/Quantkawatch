import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env";

describe("env validation", () => {
  const rsaPrivate = "-----BEGIN PRIVATE KEY-----test-----END PRIVATE KEY-----";
  const rsaPublic = "-----BEGIN PUBLIC KEY-----test-----END PUBLIC KEY-----";

  it("throws actionable error when REDIS_URL is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        LOG_LEVEL: "silent",
        MIDDLEWARE_PORT: "4001",
        PAYMENT_SERVICE_URL: "http://localhost:4010",
        QZ_LOCAL_SIGNING_SECRET: "secret",
        QZ_ADMIN_API_KEY: "admin",
        QZ_INTERNAL_ENFORCEMENT_TOKEN: "internal",
        QZ_RSA_PRIVATE_KEY_PEM: rsaPrivate,
        QZ_RSA_PUBLIC_KEY_PEM: rsaPublic
      })
    ).toThrow("REDIS_URL not set");
  });

  it("throws actionable error when admin key is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        LOG_LEVEL: "silent",
        MIDDLEWARE_PORT: "4001",
        PAYMENT_SERVICE_URL: "http://localhost:4010",
        REDIS_URL: "redis://localhost:6379",
        QZ_LOCAL_SIGNING_SECRET: "secret",
        QZ_RSA_PRIVATE_KEY_PEM: rsaPrivate,
        QZ_RSA_PUBLIC_KEY_PEM: rsaPublic
      })
    ).toThrow("QZ_ADMIN_API_KEY not set");
  });

  it("throws actionable error when internal enforcement token is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        LOG_LEVEL: "silent",
        MIDDLEWARE_PORT: "4001",
        PAYMENT_SERVICE_URL: "http://localhost:4010",
        REDIS_URL: "redis://localhost:6379",
        QZ_LOCAL_SIGNING_SECRET: "secret",
        QZ_ADMIN_API_KEY: "admin",
        QZ_RSA_PRIVATE_KEY_PEM: rsaPrivate,
        QZ_RSA_PUBLIC_KEY_PEM: rsaPublic
      })
    ).toThrow("QZ_INTERNAL_ENFORCEMENT_TOKEN not set");
  });
});
