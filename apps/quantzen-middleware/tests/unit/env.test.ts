import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env";

describe("env validation", () => {
  it("throws actionable error when REDIS_URL is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        LOG_LEVEL: "silent",
        MIDDLEWARE_PORT: "4001",
        PAYMENT_SERVICE_URL: "http://localhost:4010",
        QZ_LOCAL_SIGNING_SECRET: "secret",
        QZ_ADMIN_API_KEY: "admin",
        QZ_INTERNAL_ENFORCEMENT_TOKEN: "internal"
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
        QZ_LOCAL_SIGNING_SECRET: "secret"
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
        QZ_ADMIN_API_KEY: "admin"
      })
    ).toThrow("QZ_INTERNAL_ENFORCEMENT_TOKEN not set");
  });
});
