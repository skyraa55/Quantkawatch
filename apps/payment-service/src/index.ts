import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";

const envSchema = z.object({
  PAYMENT_SERVICE_PORT: z.coerce.number().int().positive().default(4010),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  QUANTZEN_MIDDLEWARE_URL: z.string().url().default("http://quantzen-middleware:4001"),
  QZ_INTERNAL_ENFORCEMENT_TOKEN: z.string().optional()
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

const envResult = envSchema.safeParse(process.env);
if (!envResult.success) {
  console.error("[ERROR] Invalid payment-service environment configuration:", envResult.error.flatten());
  process.exit(1);
}

const env = envResult.data;
const app = Fastify({ logger: { level: env.LOG_LEVEL } });

app.get("/health", async () => ({ status: "ok", service: "payment-service" }));

async function notifyExecution(transactionId: string) {
  if (!env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
    return;
  }
  try {
    await fetch(`${env.QUANTZEN_MIDDLEWARE_URL}/internal/transactions/executed`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-qz-internal-token": env.QZ_INTERNAL_ENFORCEMENT_TOKEN
      },
      body: JSON.stringify({ transaction_id: transactionId })
    });
  } catch {
    // Best-effort demo callback only.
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
  await notifyExecution(transactionId);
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
  await notifyExecution(transactionId);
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
  await notifyExecution(transactionId);
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "upi-payment-v1",
    payload: parsed.data
  });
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
  await notifyExecution(transactionId);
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
  await notifyExecution(transactionId);
  return reply.send({
    transaction_id: transactionId,
    status: "accepted",
    processed_at: new Date().toISOString(),
    profile: "card-debit-v1",
    payload: parsed.data
  });
});

app.listen({ port: env.PAYMENT_SERVICE_PORT, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error, "payment-service failed to start");
  process.exit(1);
});
