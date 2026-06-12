import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import Redis from "ioredis";
import {
  mapProviderStatusToInternal,
  MockUpiProvider,
  RazorpayPaymentLinksProvider,
  type UpiProvider
} from "./providers/upi-provider";
import { CircuitBreaker, TokenBucketLimiter, fetchWithTimeout } from "./runtime-controls";

function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized.includes("replace-with") ||
    normalized.includes("__replace") ||
    normalized.includes("changeme") ||
    normalized.includes("placeholder")
  );
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PAYMENT_SERVICE_PORT: z.coerce.number().int().positive().default(4010),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    PAYMENT_MAX_BODY_BYTES: z.coerce.number().int().positive().default(262_144),
    PAYMENT_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
    PAYMENT_PROVIDER_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
    PAYMENT_CALLBACK_TIMEOUT_MS: z.coerce.number().int().positive().default(2000),
    PAYMENT_RATE_LIMIT_IP_RPS: z.coerce.number().positive().default(40),
    PAYMENT_RATE_LIMIT_IP_BURST: z.coerce.number().int().positive().default(80),
    PAYMENT_RATE_LIMIT_EXPENSIVE_RPS: z.coerce.number().positive().default(4),
    PAYMENT_RATE_LIMIT_EXPENSIVE_BURST: z.coerce.number().int().positive().default(8),
    PAYMENT_PROVIDER_CB_FAILURE_THRESHOLD: z.coerce.number().int().positive().default(5),
    PAYMENT_PROVIDER_CB_RESET_MS: z.coerce.number().int().positive().default(30000),
    PAYMENT_RATE_LIMIT_KEY_TTL_SECONDS: z.coerce.number().int().positive().default(600),
    PAYMENT_UPI_TRANSACTION_TTL_SECONDS: z.coerce.number().int().positive().default(86400),
    PAYMENT_PUBLIC_BASE_URL: z.string().url().default("http://localhost:4010"),
    REDIS_URL: z
      .string({
        required_error: "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL to your shared Redis endpoint."
      })
      .min(1, "[ERROR] REDIS_URL not set.\n[ACTION] Set REDIS_URL to your shared Redis endpoint."),
    QUANTZEN_MIDDLEWARE_URL: z.string().url().default("http://quantzen-middleware:4001"),
    QZ_INTERNAL_ENFORCEMENT_TOKEN: z.string().min(1).optional(),
    UPI_PROVIDER_MODE: z.enum(["mock", "razorpay"]).default("mock"),
    RAZORPAY_BASE_URL: z.string().url().default("https://api.razorpay.com/v1"),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    QZ_REDIS_KEY_PREFIX: z.string().default("quantzen")
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === "production") {
      if (!value.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "[ERROR] QZ_INTERNAL_ENFORCEMENT_TOKEN not set.\n[ACTION] Set QZ_INTERNAL_ENFORCEMENT_TOKEN from AWS Secrets Manager/SSM."
        });
      } else if (isPlaceholder(value.QZ_INTERNAL_ENFORCEMENT_TOKEN)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "[ERROR] QZ_INTERNAL_ENFORCEMENT_TOKEN uses a placeholder value.\n[ACTION] Set a strong secret from AWS Secrets Manager/SSM."
        });
      }
    }

    if (value.UPI_PROVIDER_MODE === "razorpay") {
      if (!value.RAZORPAY_KEY_ID || !value.RAZORPAY_KEY_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "[ERROR] RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required when UPI_PROVIDER_MODE=razorpay.\n[ACTION] Set provider credentials from Secrets Manager/SSM."
        });
      }
      if ((value.RAZORPAY_KEY_ID && isPlaceholder(value.RAZORPAY_KEY_ID)) || (value.RAZORPAY_KEY_SECRET && isPlaceholder(value.RAZORPAY_KEY_SECRET))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "[ERROR] Razorpay credentials use placeholder values.\n[ACTION] Replace with real credentials from Secrets Manager/SSM."
        });
      }
    }
  });

const paymentSchema = z.object({
  amount: z.number().finite().positive(),
  beneficiary: z.string().min(1),
  account: z.string().min(1)
});

const netbankingTransferSchema = z.object({
  amount: z.number().finite().positive(),
  currency: z.string().length(3),
  payer_account: z.string().min(1),
  payee_account: z.string().min(1),
  beneficiary_id: z.string().min(1),
  channel: z.string().min(1),
  transaction_type: z.string().min(1),
  customer_id: z.string().min(1),
  session_id: z.string().min(1),
  timestamp: z.number().int().positive(),
  nonce: z.string().min(1)
});

const upiPaymentSchema = z.object({
  amount: z.number().finite().positive(),
  currency: z.string().length(3),
  upi_id: z.string().min(1),
  payee_name: z.string().min(1),
  note: z.string().min(1),
  channel: z.string().min(1),
  customer_id: z.string().min(1),
  session_id: z.string().min(1),
  timestamp: z.number().int().positive(),
  nonce: z.string().min(1)
});

const cardPaymentSchema = z.object({
  amount: z.number().finite().positive(),
  currency: z.string().length(3),
  card_last4: z.string().regex(/^\d{4}$/),
  card_network: z.string().min(1),
  card_holder: z.string().min(1),
  expiry: z.string().min(1),
  note: z.string().min(1),
  channel: z.string().min(1),
  customer_id: z.string().min(1),
  session_id: z.string().min(1),
  timestamp: z.number().int().positive(),
  nonce: z.string().min(1)
});

const upiCreateSchema = upiPaymentSchema;

const envResult = envSchema.safeParse(process.env);
if (!envResult.success) {
  console.error("[ERROR] Invalid payment-service environment configuration:", envResult.error.flatten());
  process.exit(1);
}

const env = envResult.data;
const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1
});

const app = Fastify({
  logger: {
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.x-qz-internal-token",
        "*.RAZORPAY_KEY_SECRET",
        "*.QZ_INTERNAL_ENFORCEMENT_TOKEN"
      ],
      remove: true
    }
  },
  bodyLimit: env.PAYMENT_MAX_BODY_BYTES,
  requestIdHeader: "x-request-id",
  genReqId: () => randomUUID(),
  requestTimeout: env.PAYMENT_REQUEST_TIMEOUT_MS
});

type UpiTransactionState = "PENDING" | "SUCCESS" | "FAILED";
type UpiTransactionRecord = {
  transactionId: string;
  status: UpiTransactionState;
  providerName: string;
  providerTransactionRef: string;
  providerPaymentId?: string;
  paymentUrl?: string;
  amount: number;
  upiId: string;
  note: string;
  updatedAt: string;
};

const upiTransactionKey = (transactionId: string) => `${env.QZ_REDIS_KEY_PREFIX}:payment:upi:${transactionId}`;
const ipLimiter = new TokenBucketLimiter(redis, {
  keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:payment:rate-limit:ip`,
  keyTtlSeconds: env.PAYMENT_RATE_LIMIT_KEY_TTL_SECONDS
});
const expensiveLimiter = new TokenBucketLimiter(redis, {
  keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:payment:rate-limit:expensive`,
  keyTtlSeconds: env.PAYMENT_RATE_LIMIT_KEY_TTL_SECONDS
});
const providerCircuitBreaker = new CircuitBreaker(env.PAYMENT_PROVIDER_CB_FAILURE_THRESHOLD, env.PAYMENT_PROVIDER_CB_RESET_MS);
const metrics = {
  requestsTotal: 0,
  errorsTotal: 0,
  rateLimitedTotal: 0,
  providerTimeoutTotal: 0,
  providerCircuitOpenTotal: 0
};

const providerFetch: typeof fetch = async (url, init = {}) => {
  if (providerCircuitBreaker.isOpen()) {
    metrics.providerCircuitOpenTotal += 1;
    throw new Error("provider_circuit_open");
  }

  try {
    const response = await fetchWithTimeout(fetch, String(url), init, env.PAYMENT_PROVIDER_TIMEOUT_MS);
    if (response.status >= 500) {
      providerCircuitBreaker.markFailure();
    } else {
      providerCircuitBreaker.markSuccess();
    }
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      metrics.providerTimeoutTotal += 1;
    }
    providerCircuitBreaker.markFailure();
    throw error;
  }
};

const upiProvider: UpiProvider =
  env.UPI_PROVIDER_MODE === "razorpay" && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
    ? new RazorpayPaymentLinksProvider({
        baseUrl: env.RAZORPAY_BASE_URL,
        keyId: env.RAZORPAY_KEY_ID,
        keySecret: env.RAZORPAY_KEY_SECRET,
        fetchImpl: providerFetch
      })
    : new MockUpiProvider({ paymentBaseUrl: env.PAYMENT_PUBLIC_BASE_URL });

app.addHook("onRequest", async (request, reply) => {
  reply.header("x-request-id", String(request.id));
  (request as { __startAtMs?: number }).__startAtMs = Date.now();
});

app.addHook("preHandler", async (request, reply) => {
  metrics.requestsTotal += 1;
  const routePath = normalizePath(request.routeOptions.url ?? request.url);
  if (routePath === "/health" || routePath === "/healthz" || routePath === "/readyz") {
    return;
  }

  const ipAddress = request.ip || "unknown";
  const ipResult = await ipLimiter.consume(`ip:${ipAddress}`, {
    tokensPerSecond: env.PAYMENT_RATE_LIMIT_IP_RPS,
    burst: env.PAYMENT_RATE_LIMIT_IP_BURST
  });
  if (!ipResult.allowed) {
    metrics.rateLimitedTotal += 1;
    reply.header("retry-after", String(ipResult.retryAfterSeconds));
    return reply.status(429).send({
      error: "rate_limited",
      reason: "ip_rate_limited",
      decision: "blocked",
      retry_after_seconds: ipResult.retryAfterSeconds,
      request_id: String(request.id),
      timestamp: new Date().toISOString()
    });
  }

  if (routePath.startsWith("/api/upi/create") || routePath.startsWith("/api/upi/status")) {
    const expensiveResult = await expensiveLimiter.consume(`expensive:${ipAddress}`, {
      tokensPerSecond: env.PAYMENT_RATE_LIMIT_EXPENSIVE_RPS,
      burst: env.PAYMENT_RATE_LIMIT_EXPENSIVE_BURST
    });
    if (!expensiveResult.allowed) {
      metrics.rateLimitedTotal += 1;
      reply.header("retry-after", String(expensiveResult.retryAfterSeconds));
      return reply.status(429).send({
        error: "rate_limited",
        reason: "expensive_route_rate_limited",
        decision: "blocked",
        retry_after_seconds: expensiveResult.retryAfterSeconds,
        request_id: String(request.id),
        timestamp: new Date().toISOString()
      });
    }
  }
});

app.addHook("onSend", async (request, reply, payload) => {
  reply.header("x-content-type-options", "nosniff");
  reply.header("x-frame-options", "DENY");
  reply.header("referrer-policy", "no-referrer");
  reply.header("permissions-policy", "camera=(), microphone=(), geolocation=()");
  reply.header("strict-transport-security", "max-age=63072000; includeSubDomains; preload");
  reply.header("cache-control", "no-store");
  reply.header("x-request-id", String(request.id));
  return payload;
});

app.addHook("onResponse", async (request, reply) => {
  const startAtMs = (request as { __startAtMs?: number }).__startAtMs ?? Date.now();
  const durationMs = Date.now() - startAtMs;
  if (reply.statusCode >= 500) {
    metrics.errorsTotal += 1;
  }
  request.log.info(
    {
      event: "http_request",
      request_id: request.id,
      method: request.method,
      route: normalizePath(request.routeOptions.url ?? request.url),
      status_code: reply.statusCode,
      duration_ms: durationMs
    },
    "request completed"
  );
});

app.setErrorHandler((error, request, reply) => {
  const statusCode =
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof (error as { statusCode?: unknown }).statusCode === "number"
      ? (error as { statusCode: number }).statusCode
      : 500;
  if (statusCode >= 500) {
    metrics.errorsTotal += 1;
    request.log.error({ err: error }, "unhandled payment-service error");
  }
  reply.status(statusCode).send({
    error: statusCode >= 500 ? "internal_error" : "request_failed",
    reason:
      statusCode >= 500 && env.NODE_ENV === "production"
        ? "internal_error"
        : error instanceof Error
          ? error.message
          : "request_failed",
    request_id: String(request.id),
    timestamp: new Date().toISOString()
  });
});

app.get("/health", async () => ({ status: "ok", service: "payment-service" }));

app.get("/healthz", async () => ({
  status: "ok",
  service: "payment-service",
  provider_mode: env.UPI_PROVIDER_MODE
}));

app.get("/readyz", async (request, reply) => {
  if (providerCircuitBreaker.isOpen()) {
    return reply.status(503).send({
      status: "not_ready",
      provider_circuit: "open",
      retry_after_ms: providerCircuitBreaker.retryAfterMs(),
      request_id: String(request.id)
    });
  }

  return {
    status: "ready",
    provider_circuit: "closed",
    provider_mode: env.UPI_PROVIDER_MODE,
    metrics
  };
});

app.get("/metrics", async () => ({
  service: "payment-service",
  timestamp: new Date().toISOString(),
  http_requests_total: metrics.requestsTotal,
  http_errors_total: metrics.errorsTotal,
  rate_limited_total: metrics.rateLimitedTotal,
  provider_timeout_total: metrics.providerTimeoutTotal,
  provider_circuit_open_total: metrics.providerCircuitOpenTotal
}));

async function putUpiTransaction(record: UpiTransactionRecord): Promise<void> {
  await redis.set(
    upiTransactionKey(record.transactionId),
    JSON.stringify(record),
    "EX",
    env.PAYMENT_UPI_TRANSACTION_TTL_SECONDS
  );
}

async function getUpiTransaction(transactionId: string): Promise<UpiTransactionRecord | undefined> {
  const raw = await redis.get(upiTransactionKey(transactionId));
  if (!raw) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as UpiTransactionRecord;
  } catch {
    return undefined;
  }
}

async function notifyExecution(transactionId: string, requestId: string) {
  if (!env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
    return;
  }
  try {
    await fetchWithTimeout(
      fetch,
      `${env.QUANTZEN_MIDDLEWARE_URL}/internal/transactions/executed`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-qz-internal-token": env.QZ_INTERNAL_ENFORCEMENT_TOKEN,
          "x-request-id": requestId
        },
        body: JSON.stringify({ transaction_id: transactionId })
      },
      env.PAYMENT_CALLBACK_TIMEOUT_MS
    );
  } catch {
    // Best-effort callback only.
  }
}

async function notifyLifecycle(
  transactionId: string,
  status: UpiTransactionState,
  requestId: string,
  metadata?: Record<string, unknown>
) {
  if (!env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
    return;
  }
  try {
    await fetchWithTimeout(
      fetch,
      `${env.QUANTZEN_MIDDLEWARE_URL}/internal/transactions/status`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-qz-internal-token": env.QZ_INTERNAL_ENFORCEMENT_TOKEN,
          "x-request-id": requestId
        },
        body: JSON.stringify({
          transaction_id: transactionId,
          status,
          metadata
        })
      },
      env.PAYMENT_CALLBACK_TIMEOUT_MS
    );
  } catch {
    // Best-effort callback only.
  }
}

app.post("/api/payment", async (request, reply) => {
  const parsed = paymentSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();
  await notifyExecution(transactionId, String(request.id));
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    payload: parsed.data
  });
});

app.post("/api/netbanking/transfer", async (request, reply) => {
  const parsed = netbankingTransferSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();
  await notifyExecution(transactionId, String(request.id));
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "netbanking-transfer-v1",
    payload: parsed.data
  });
});

app.post("/api/upi/pay", async (request, reply) => {
  const parsed = upiPaymentSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();
  await notifyExecution(transactionId, String(request.id));
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "upi-payment-v1",
    payload: parsed.data
  });
});

app.post("/api/upi/create", async (request, reply) => {
  const parsed = upiCreateSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  if (providerCircuitBreaker.isOpen()) {
    return reply.status(503).send({
      error: "upi_provider_circuit_open",
      reason: "provider_temporarily_unavailable",
      retry_after_ms: providerCircuitBreaker.retryAfterMs(),
      timestamp: new Date().toISOString(),
      request_id: String(request.id)
    });
  }

  const payload = parsed.data;
  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();

  try {
    const providerResult = await upiProvider.createPayment({
      transactionId,
      amount: payload.amount,
      currency: payload.currency,
      upiId: payload.upi_id,
      payeeName: payload.payee_name,
      note: payload.note,
      customerId: payload.customer_id
    });
    const simulatedOutcome =
      payload.upi_id === "failure@razorpay" ? "FAILED" : payload.upi_id === "success@razorpay" ? "SUCCESS" : undefined;
    const normalizedStatus = simulatedOutcome ?? mapProviderStatusToInternal(providerResult.rawStatus);
    const record: UpiTransactionRecord = {
      transactionId,
      status: normalizedStatus,
      providerName: providerResult.providerName,
      providerTransactionRef: providerResult.providerTransactionRef,
      providerPaymentId: providerResult.providerPaymentId,
      paymentUrl: providerResult.paymentUrl,
      amount: payload.amount,
      upiId: payload.upi_id,
      note: payload.note,
      updatedAt: new Date().toISOString()
    };
    await putUpiTransaction(record);

    await notifyLifecycle(transactionId, normalizedStatus, String(request.id), {
      provider_name: record.providerName,
      provider_reference: record.providerTransactionRef,
      provider_payment_id: record.providerPaymentId,
      payment_url: record.paymentUrl
    });

    return reply.send({
      transaction_id: transactionId,
      status: normalizedStatus,
      processed_at: record.updatedAt,
      profile: "upi-payment-v1",
      provider_name: record.providerName,
      provider_reference: record.providerTransactionRef,
      provider_payment_id: record.providerPaymentId,
      payment_url: record.paymentUrl,
      payload
    });
  } catch (error) {
    if (error instanceof Error && error.message === "provider_circuit_open") {
      return reply.status(503).send({
        error: "upi_provider_circuit_open",
        reason: "provider_temporarily_unavailable",
        retry_after_ms: providerCircuitBreaker.retryAfterMs(),
        transaction_id: transactionId,
        processed_at: new Date().toISOString()
      });
    }
    return reply.status(502).send({
      error: "upi_provider_unavailable",
      reason: error instanceof Error ? error.message : "provider_error",
      transaction_id: transactionId,
      processed_at: new Date().toISOString()
    });
  }
});

app.get("/api/upi/status/:transactionId", async (request, reply) => {
  const { transactionId } = request.params as { transactionId: string };
  const record = await getUpiTransaction(transactionId);
  if (!record) {
    return reply.status(404).send({
      error: "not_found",
      reason: `UPI transaction ${transactionId} not found`
    });
  }

  if (providerCircuitBreaker.isOpen()) {
    return reply.status(503).send({
      error: "upi_provider_circuit_open",
      reason: "provider_temporarily_unavailable",
      retry_after_ms: providerCircuitBreaker.retryAfterMs(),
      transaction_id: transactionId,
      timestamp: new Date().toISOString()
    });
  }

  if (env.UPI_PROVIDER_MODE === "mock" && (record.status === "SUCCESS" || record.status === "FAILED")) {
    return reply.send({
      transaction_id: transactionId,
      status: record.status,
      provider_name: record.providerName,
      provider_reference: record.providerTransactionRef,
      provider_payment_id: record.providerPaymentId,
      payment_url: record.paymentUrl,
      amount: record.amount,
      upi_id: record.upiId,
      note: record.note,
      updated_at: record.updatedAt
    });
  }

  try {
    const providerStatus = await upiProvider.fetchStatus({
      providerTransactionRef: record.providerTransactionRef,
      providerPaymentId: record.providerPaymentId
    });
    let nextStatus = mapProviderStatusToInternal(providerStatus.rawStatus);
    if (record.upiId === "success@razorpay") {
      nextStatus = "SUCCESS";
    }
    if (record.upiId === "failure@razorpay") {
      nextStatus = "FAILED";
    }
    const updated: UpiTransactionRecord = {
      ...record,
      status: nextStatus,
      providerName: providerStatus.providerName,
      providerTransactionRef: providerStatus.providerTransactionRef,
      providerPaymentId: providerStatus.providerPaymentId ?? record.providerPaymentId,
      updatedAt: new Date().toISOString()
    };
    await putUpiTransaction(updated);

    await notifyLifecycle(transactionId, nextStatus, String(request.id), {
      provider_name: updated.providerName,
      provider_reference: updated.providerTransactionRef,
      provider_payment_id: updated.providerPaymentId,
      payment_url: updated.paymentUrl
    });

    return reply.send({
      transaction_id: transactionId,
      status: updated.status,
      provider_name: updated.providerName,
      provider_reference: updated.providerTransactionRef,
      provider_payment_id: updated.providerPaymentId,
      payment_url: updated.paymentUrl,
      amount: updated.amount,
      upi_id: updated.upiId,
      note: updated.note,
      updated_at: updated.updatedAt
    });
  } catch (error) {
    if (error instanceof Error && error.message === "provider_circuit_open") {
      return reply.status(503).send({
        error: "upi_provider_circuit_open",
        reason: "provider_temporarily_unavailable",
        retry_after_ms: providerCircuitBreaker.retryAfterMs(),
        transaction_id: transactionId,
        timestamp: new Date().toISOString()
      });
    }
    return reply.status(502).send({
      error: "upi_provider_unavailable",
      reason: error instanceof Error ? error.message : "provider_error",
      transaction_id: transactionId
    });
  }
});

app.get("/api/upi/mock/:transactionId", async (request, reply) => {
  if (env.UPI_PROVIDER_MODE !== "mock") {
    return reply.status(404).type("text/plain").send("Mock UPI page is available only in UPI_PROVIDER_MODE=mock");
  }

  const { transactionId } = request.params as { transactionId: string };
  const record = await getUpiTransaction(transactionId);
  if (!record) {
    return reply.status(404).type("text/plain").send(`UPI transaction ${transactionId} not found`);
  }

  const safeTxId = escapeHtml(record.transactionId);
  const safeUpiId = escapeHtml(record.upiId);
  const safeAmount = escapeHtml(String(record.amount));
  const safeStatus = escapeHtml(record.status);

  return reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>QuantZen Mock UPI</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #f3f6ff; margin: 0; }
    .wrap { max-width: 560px; margin: 48px auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 12px 30px rgba(20,30,60,.12); }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { margin: 6px 0; color: #1f2937; }
    code { background: #eef2ff; padding: 2px 6px; border-radius: 6px; }
    .row { margin-top: 18px; display: flex; gap: 10px; flex-wrap: wrap; }
    .btn { border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
    .ok { background: #0f766e; color: #fff; }
    .fail { background: #b91c1c; color: #fff; }
    .back { background: #1d4ed8; color: #fff; }
    .note { margin-top: 12px; font-size: 13px; color: #4b5563; }
  </style>
</head>
<body>
  <main class="wrap">
    <h1>Mock UPI Authorization</h1>
    <p><strong>Transaction:</strong> <code>${safeTxId}</code></p>
    <p><strong>UPI ID:</strong> ${safeUpiId}</p>
    <p><strong>Amount:</strong> INR ${safeAmount}</p>
    <p><strong>Current status:</strong> ${safeStatus}</p>
    <div class="row">
      <a class="btn ok" href="/api/upi/mock/${encodeURIComponent(record.transactionId)}/complete?status=SUCCESS">Authorize Payment</a>
      <a class="btn fail" href="/api/upi/mock/${encodeURIComponent(record.transactionId)}/complete?status=FAILED">Fail Payment</a>
      <a class="btn back" href="http://localhost:5173/dashboard">Back to Customer Dashboard</a>
    </div>
    <p class="note">After action, return to the app and click "Refresh UPI Status".</p>
  </main>
</body>
</html>`);
});

app.get("/api/upi/mock/:transactionId/complete", async (request, reply) => {
  if (env.UPI_PROVIDER_MODE !== "mock") {
    return reply.status(404).type("text/plain").send("Mock UPI flow is disabled");
  }

  const { transactionId } = request.params as { transactionId: string };
  const statusParam = String((request.query as { status?: string })?.status ?? "").toUpperCase();
  const nextStatus: UpiTransactionState = statusParam === "FAILED" ? "FAILED" : "SUCCESS";
  const existing = await getUpiTransaction(transactionId);
  if (!existing) {
    return reply.status(404).type("text/plain").send(`UPI transaction ${transactionId} not found`);
  }

  const updated: UpiTransactionRecord = {
    ...existing,
    status: nextStatus,
    updatedAt: new Date().toISOString()
  };
  await putUpiTransaction(updated);
  await notifyLifecycle(transactionId, nextStatus, String(request.id), {
    provider_name: updated.providerName,
    provider_reference: updated.providerTransactionRef,
    provider_payment_id: updated.providerPaymentId,
    payment_url: updated.paymentUrl,
    mock_action: nextStatus.toLowerCase()
  });

  return reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>QuantZen Mock UPI</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #ecfdf5; margin: 0; }
    .wrap { max-width: 560px; margin: 48px auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 12px 30px rgba(20,30,60,.12); }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { margin: 6px 0; color: #1f2937; }
    a { color: #1d4ed8; font-weight: 700; }
    .row { margin-top: 14px; display: flex; gap: 10px; flex-wrap: wrap; }
    .btn { border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
    .back { background: #1d4ed8; color: #fff; }
  </style>
</head>
<body>
  <main class="wrap">
    <h1>Mock action completed</h1>
    <p>Transaction <code>${escapeHtml(transactionId)}</code> marked as <strong>${escapeHtml(nextStatus)}</strong>.</p>
    <p>Go back to your app and click <strong>Refresh UPI Status</strong>.</p>
    <p><a href="/api/upi/mock/${encodeURIComponent(transactionId)}">Back to mock page</a></p>
    <div class="row">
      <a class="btn back" href="http://localhost:5173/dashboard">Back to Customer Dashboard</a>
    </div>
  </main>
</body>
</html>`);
});

app.post("/api/card/credit/pay", async (request, reply) => {
  const parsed = cardPaymentSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();
  await notifyExecution(transactionId, String(request.id));
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "card-credit-v1",
    payload: parsed.data
  });
});

app.post("/api/card/debit/pay", async (request, reply) => {
  const parsed = cardPaymentSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const transactionId =
    typeof request.headers["x-qz-transaction-id"] === "string" && request.headers["x-qz-transaction-id"].length > 0
      ? request.headers["x-qz-transaction-id"]
      : randomUUID();
  await notifyExecution(transactionId, String(request.id));
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "card-debit-v1",
    payload: parsed.data
  });
});

const run = async () => {
  await redis.connect();
  await redis.ping();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    app.log.info({ signal }, "shutdown signal received");
    await app.close();
    await redis.quit();
  };

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  await app.listen({ port: env.PAYMENT_SERVICE_PORT, host: "0.0.0.0" });
};

run().catch((error) => {
  app.log.error(error, "payment-service failed to start");
  process.exit(1);
});

function normalizePath(pathOrUrl: string): string {
  const base = pathOrUrl.split("?")[0] ?? pathOrUrl;
  return base.startsWith("/") ? base : `/${base}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
