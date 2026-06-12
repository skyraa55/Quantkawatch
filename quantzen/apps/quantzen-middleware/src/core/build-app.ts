import Fastify from "fastify";
import cors from "@fastify/cors";
import Redis from "ioredis";
import { createHash, randomUUID } from "node:crypto";
import {
  canonicalizeByProfile,
  canonicalizeWithProfileContext,
  cardPaymentSchema,
  netbankingTransferSchema,
  transactionPayloadSchema,
  upiPaymentSchema
} from "@quantzen/core";
import type { AppEnv } from "../config/env";
import { EnforcementEngine } from "./enforcement-engine";
import { AuditLogService } from "../services/audit-log-service";
import { AuthorizationReceiptService } from "../services/authorization-receipt-service";
import { NonceService } from "../services/nonce-service";
import { PolicyService } from "../services/policy-service";
import { createCryptoServices } from "../services/signature-service";
import { ServiceRegistryService } from "../services/service-registry-service";
import { KeyRegistryService } from "../services/key-registry-service";
import { SessionContextService } from "../services/session-context-service";
import { IdentityRegistryService } from "../services/identity-registry-service";
import { DeviceRegistryService } from "../services/device-registry-service";
import { BindingValidationService, type BindingValidationResult } from "../services/binding-validation-service";
import { StepUpTokenService } from "../services/step-up-token-service";
import type { AuditEventType, AuditRecord, LifecycleState, LifecycleTransition, PolicyMode } from "../types/audit";
import type { AuthorizationContext } from "../services/authorization-service";
import type { DeploymentEnvironment } from "../types/service-registry";
import { CircuitBreaker, TokenBucketLimiter, fetchWithTimeout } from "./runtime-guards";
import { registerFrontendCompatRoutes } from "./frontend-compat-routes";
import { registerDemoCustomerRoutes } from "./demo-customer-routes";

export type BuildAppDeps = {
  env: AppEnv;
  redisClient?: Redis;
  fetchImpl?: typeof fetch;
};

export async function buildApp({ env, redisClient, fetchImpl = fetch }: BuildAppDeps) {
  const normalizePem = (value: string) => value.replace(/\\n/g, "\n");
  const corsAllowedOrigins = parseCommaSeparatedList(env.QZ_CORS_ALLOWED_ORIGINS);
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.x-qz-admin-key",
          "req.headers.x-qz-internal-token",
          "req.headers.x-api-key",
          "*.QZ_LOCAL_SIGNING_SECRET",
          "*.QZ_ADMIN_API_KEY",
          "*.QZ_INTERNAL_ENFORCEMENT_TOKEN",
          "*.RAZORPAY_KEY_SECRET"
        ],
        remove: true
      }
    },
    bodyLimit: env.QZ_MAX_BODY_BYTES,
    requestIdHeader: "x-request-id",
    genReqId: () => randomUUID(),
    requestTimeout: env.QZ_REQUEST_TIMEOUT_MS
  });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (corsAllowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("origin_not_allowed"), false);
    },
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "content-type",
      "x-qz-admin-key",
      "x-qz-signature",
      "x-qz-timestamp",
      "x-qz-nonce",
      "x-qz-alg",
      "x-request-id",
      "x-api-key"
    ],
    exposedHeaders: ["x-request-id"]
  });

  const upstreamCircuitBreaker = new CircuitBreaker(env.QZ_UPSTREAM_CB_FAILURE_THRESHOLD, env.QZ_UPSTREAM_CB_RESET_MS);
  const expensiveRoutePrefixes = ["/api/upi/create", "/api/upi/status", "/internal/enforce"];
  const runtimeMetrics = {
    requestsTotal: 0,
    errorsTotal: 0,
    rateLimitedTotal: 0,
    upstreamTimeoutsTotal: 0,
    upstreamCircuitOpenTotal: 0
  };

  const redis =
    redisClient ??
    new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1
    });

  try {
    if (!redisClient) {
      await redis.connect();
    }
    await redis.ping();
  } catch (error) {
    if (!redisClient) {
      throw new Error(
        `[ERROR] Unable to connect to Redis at ${env.REDIS_URL}.\n[ACTION] Ensure Redis is running and REDIS_URL is correct. ${
          error instanceof Error ? error.message : ""
        }`
      );
    }
    throw error;
  }

  app.addHook("onClose", async () => {
    if (!redisClient) {
      await redis.quit();
    }
  });

  const ipRateLimiter = new TokenBucketLimiter(redis, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:rate-limit:ip`,
    keyTtlSeconds: env.QZ_RATE_LIMIT_KEY_TTL_SECONDS
  });
  const identityRateLimiter = new TokenBucketLimiter(redis, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:rate-limit:identity`,
    keyTtlSeconds: env.QZ_RATE_LIMIT_KEY_TTL_SECONDS
  });
  const expensiveRateLimiter = new TokenBucketLimiter(redis, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:rate-limit:expensive`,
    keyTtlSeconds: env.QZ_RATE_LIMIT_KEY_TTL_SECONDS
  });
  const nonceService = new NonceService(redis, env.QZ_NONCE_TTL_SECONDS);
  const policyService = new PolicyService(env.QZ_POLICY_CONFIG_PATH, env.QZ_POLICY_HISTORY_PATH);
  const serviceRegistry = new ServiceRegistryService(env.QZ_SERVICE_REGISTRY_PATH);
  const keyRegistry = new KeyRegistryService(env.QZ_KEY_REGISTRY_PATH);
  const identityRegistry = new IdentityRegistryService(env.QZ_IDENTITY_REGISTRY_PATH ?? "/tmp/qz-identities.json");
  const deviceRegistry = new DeviceRegistryService(env.QZ_DEVICE_REGISTRY_PATH ?? "/tmp/qz-devices.json");
  const auditLogService = new AuditLogService(redis, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:audit`,
    maxRecords: env.QZ_AUDIT_MAX_RECORDS,
    ttlSeconds: env.QZ_AUDIT_TTL_SECONDS
  });
  const sessionContextService = new SessionContextService(redis, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:sessions`,
    ttlSeconds: env.QZ_SESSION_TTL_SECONDS
  });
  const cryptoServices = await createCryptoServices({
    hmacSecret: env.QZ_LOCAL_SIGNING_SECRET,
    rsaPrivateKeyPem: normalizePem(env.QZ_RSA_PRIVATE_KEY_PEM),
    rsaPublicKeyPem: normalizePem(env.QZ_RSA_PUBLIC_KEY_PEM),
    mlDsaEnabled: env.QZ_ML_DSA_ENABLED,
    mlDsaSeedB64Url: env.QZ_ML_DSA_SEED_B64URL,
    environment: env.QZ_ENVIRONMENT,
    resolveActiveKey: (algorithm, environment) => keyRegistry.resolveActive(algorithm, environment)
  });
  const receiptService = new AuthorizationReceiptService(redis, cryptoServices.signatureProvider, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:receipts`,
    ttlSeconds: env.QZ_AUDIT_TTL_SECONDS
  });
  const stepUpTokenService = new StepUpTokenService(redis, cryptoServices.signatureProvider, cryptoServices.signatureVerifier, {
    keyPrefix: `${env.QZ_REDIS_KEY_PREFIX}:stepup`,
    defaultTtlSeconds: env.QZ_STEP_UP_TOKEN_TTL_SECONDS
  });
  const bindingValidationService = new BindingValidationService(identityRegistry, deviceRegistry, sessionContextService);

  const enforcementEngine = new EnforcementEngine(cryptoServices.signatureVerifier, nonceService);

  type ProtectedProfile = "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1";
  type EvaluateResult = {
    transactionId: string;
    nowIso: string;
    enforcement: Awaited<ReturnType<EnforcementEngine["enforce"]>>;
    serviceConfig: ReturnType<ServiceRegistryService["resolve"]>;
    policyMode: PolicyMode;
    bodyAmount: number;
    bodyBeneficiary: string;
    bodyAccount: string;
    rawHeaders: {
      signature?: string;
      timestamp?: string;
      nonce?: string;
      algorithm?: string;
    };
    authorizationContext: AuthorizationContext;
    canonicalHash: string;
    bindingValidation: BindingValidationResult;
    stepUpValidation: Awaited<ReturnType<StepUpTokenService["validate"]>>;
  };

  const routeToProfile: Record<string, ProtectedProfile> = {
    "/api/payment": "payment-v1",
    "/api/netbanking/transfer": "netbanking-transfer-v1",
    "/api/upi/pay": "upi-payment-v1",
    "/api/upi/create": "upi-payment-v1",
    "/api/card/credit/pay": "card-credit-v1",
    "/api/card/debit/pay": "card-debit-v1"
  };

  const profileToRoute: Record<ProtectedProfile, string> = {
    "payment-v1": "/api/payment",
    "netbanking-transfer-v1": "/api/netbanking/transfer",
    "upi-payment-v1": "/api/upi/pay",
    "card-credit-v1": "/api/card/credit/pay",
    "card-debit-v1": "/api/card/debit/pay"
  };
  const protectControlPlane = env.NODE_ENV === "production" ? env.QZ_CONTROL_PLANE_PROTECTION : false;

  app.addHook("onRequest", async (request, reply) => {
    const requestId = String(request.id);
    reply.header("x-request-id", requestId);
    (request as { __qzStartAtMs?: number }).__qzStartAtMs = Date.now();
  });

  app.addHook("preHandler", async (request, reply) => {
    runtimeMetrics.requestsTotal += 1;

    const routePath = normalizeRoutePath(request.routeOptions.url ?? request.url);
    if (routePath === "/health" || routePath === "/healthz" || routePath === "/readyz") {
      return;
    }

    const ipAddress = request.ip || "unknown";
    const ipResult = await ipRateLimiter.consume(`ip:${ipAddress}`, {
      tokensPerSecond: env.QZ_RATE_LIMIT_IP_RPS,
      burst: env.QZ_RATE_LIMIT_IP_BURST
    });
    if (!ipResult.allowed) {
      runtimeMetrics.rateLimitedTotal += 1;
      request.log.warn({ route: routePath, limiter: "ip", ipAddress }, "request rate limited");
      return sendRateLimit(reply, request.id, ipResult.retryAfterSeconds, "ip_rate_limited");
    }

    const identityKey = resolveIdentityKey(request.headers as Record<string, unknown>, request.body);
    if (identityKey) {
      const identityResult = await identityRateLimiter.consume(`identity:${identityKey}`, {
        tokensPerSecond: env.QZ_RATE_LIMIT_IDENTITY_RPS,
        burst: env.QZ_RATE_LIMIT_IDENTITY_BURST
      });
      if (!identityResult.allowed) {
        runtimeMetrics.rateLimitedTotal += 1;
        request.log.warn({ route: routePath, limiter: "identity", identityKey }, "request rate limited");
        return sendRateLimit(reply, request.id, identityResult.retryAfterSeconds, "identity_rate_limited");
      }
    }

    if (expensiveRoutePrefixes.some((prefix) => routePath.startsWith(prefix))) {
      const expensiveResult = await expensiveRateLimiter.consume(`expensive:${ipAddress}`, {
        tokensPerSecond: env.QZ_RATE_LIMIT_EXPENSIVE_RPS,
        burst: env.QZ_RATE_LIMIT_EXPENSIVE_BURST
      });
      if (!expensiveResult.allowed) {
        runtimeMetrics.rateLimitedTotal += 1;
        request.log.warn({ route: routePath, limiter: "expensive", ipAddress }, "request rate limited");
        return sendRateLimit(reply, request.id, expensiveResult.retryAfterSeconds, "expensive_route_rate_limited");
      }
    }

    if (protectControlPlane && isControlPlanePath(routePath)) {
      const isAuthorized = hasValidAdminOrInternalToken(request.headers as Record<string, unknown>, env);
      if (!isAuthorized) {
        return reply.status(403).send({
          error: "forbidden",
          reason: "control_plane_protected",
          decision: "blocked",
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
    const startedAtMs = (request as { __qzStartAtMs?: number }).__qzStartAtMs ?? Date.now();
    const durationMs = Date.now() - startedAtMs;
    if (reply.statusCode >= 500) {
      runtimeMetrics.errorsTotal += 1;
    }
    request.log.info(
      {
        event: "http_request",
        request_id: request.id,
        method: request.method,
        route: normalizeRoutePath(request.routeOptions.url ?? request.url),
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
      runtimeMetrics.errorsTotal += 1;
    }

    const requestId = String(request.id);
    if (statusCode >= 500) {
      request.log.error({ err: error, request_id: requestId }, "unhandled middleware error");
    } else {
      request.log.warn({ request_id: requestId, error: error instanceof Error ? error.message : "request_error" }, "request failed");
    }

    const message =
      statusCode >= 500 && env.NODE_ENV === "production"
        ? "internal_error"
        : error instanceof Error
          ? error.message
          : "request_failed";
    reply.status(statusCode).send({
      error: statusCode >= 500 ? "internal_error" : "request_failed",
      reason: message,
      decision: "blocked",
      request_id: requestId,
      timestamp: new Date().toISOString()
    });
  });

  function resolveProfileFromPath(path: string): ProtectedProfile | undefined {
    return routeToProfile[path];
  }

  function validateBodyForProfile(profile: ProtectedProfile, body: unknown): Record<string, unknown> {
    if (profile === "payment-v1") {
      const parsed = transactionPayloadSchema.safeParse(body);
      if (!parsed.success) {
        throw new Error(`invalid_payload:Payload validation failed:${JSON.stringify(parsed.error.flatten())}`);
      }
      return parsed.data;
    }

    if (profile === "netbanking-transfer-v1") {
      const parsed = netbankingTransferSchema.safeParse(body);
      if (!parsed.success) {
        throw new Error(`invalid_payload:Netbanking transfer payload validation failed:${JSON.stringify(parsed.error.flatten())}`);
      }
      return parsed.data;
    }
    if (profile === "upi-payment-v1") {
      const parsed = upiPaymentSchema.safeParse(body);
      if (!parsed.success) {
        throw new Error(`invalid_payload:UPI payment payload validation failed:${JSON.stringify(parsed.error.flatten())}`);
      }
      return parsed.data;
    }
    const parsed = cardPaymentSchema.safeParse(body);
    if (!parsed.success) {
      throw new Error(`invalid_payload:Card payment payload validation failed:${JSON.stringify(parsed.error.flatten())}`);
    }
    return parsed.data;
  }

  function profileRequiresBodyTimestamp(profile: ProtectedProfile): boolean {
    return profile !== "payment-v1";
  }

  function canonicalizeForProfile(profile: ProtectedProfile, body: Record<string, unknown>, nowMs: number, nonce: string): string {
    if (profile === "payment-v1") {
      return canonicalizeByProfile("payment-v1", {
        amount: Number(body.amount),
        beneficiary: String(body.beneficiary),
        account: String(body.account),
        timestamp: nowMs,
        nonce,
        user_id: optionalString(body.user_id),
        session_id: optionalString(body.session_id),
        device_id: optionalString(body.device_id),
        channel: optionalString(body.channel),
        step_up_token: optionalString(body.step_up_token)
      });
    }

    if (profile === "netbanking-transfer-v1") {
      return canonicalizeWithProfileContext("netbanking-transfer-v1", body);
    }
    if (profile === "upi-payment-v1") {
      return canonicalizeWithProfileContext("upi-payment-v1", body);
    }
    if (profile === "card-credit-v1") {
      return canonicalizeWithProfileContext("card-credit-v1", body);
    }
    return canonicalizeWithProfileContext("card-debit-v1", body);
  }

  async function evaluateProtectedRequest(params: {
    routePath: string;
    body: Record<string, unknown>;
    headers: Record<string, unknown>;
    environment?: DeploymentEnvironment;
    serviceHint?: string;
  }): Promise<EvaluateResult> {
    const transactionId = randomUUID();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const environment = params.environment ?? env.QZ_ENVIRONMENT;
    const profile = resolveProfileFromPath(params.routePath);

    if (!profile) {
      throw new Error("unsupported_route:Route is not protected by QuantZen");
    }

    const resolvedServiceConfig = serviceRegistry.resolve(params.routePath, environment, params.serviceHint);
    const serviceConfig = policyService.resolveEffectiveServiceConfig(resolvedServiceConfig);
    const timestampHeader = readHeader(params.headers, "x-qz-timestamp").value;
    const nonceHeader = readHeader(params.headers, "x-qz-nonce").value;
    const signatureHeader = readHeader(params.headers, "x-qz-signature").value;
    const algHeader = readHeader(params.headers, "x-qz-alg").value;
    const hasCompleteSignature = Boolean(signatureHeader && timestampHeader && nonceHeader && algHeader);
    const authorizationContext: AuthorizationContext = {
      amount: Number(params.body.amount ?? 0),
      user_id: String(params.body.user_id ?? params.body.customer_id ?? ""),
      session_id: String(params.body.session_id ?? ""),
      device_id: String(params.body.device_id ?? ""),
      channel: String(params.body.channel ?? ""),
      step_up_token: params.body.step_up_token ? String(params.body.step_up_token) : undefined,
      profile,
      service_id: serviceConfig?.service_id
    };

    const effectivePolicy = policyService.resolvePolicyConfig(serviceConfig?.policy_id);
    const policyMode: PolicyMode = effectivePolicy.signature_required_for_all_transactions ? "strict" : "standard";
    const policy = policyService.evaluateForPolicy(serviceConfig?.policy_id, {
      amount: Number(params.body.amount ?? 0),
      hasSignature: hasCompleteSignature
    });

    const canonicalTimestamp = Number(timestampHeader ?? nowMs);
    const canonicalNonce = nonceHeader ?? "unsigned";

    const canonicalPayload = canonicalizeForProfile(
      profile,
      params.body,
      Number.isFinite(canonicalTimestamp) ? canonicalTimestamp : nowMs,
      canonicalNonce
    );
    const canonicalHash = createHash("sha256").update(canonicalPayload).digest("hex");
    const canonicalForStepUp = canonicalizeForProfile(
      profile,
      {
        ...params.body,
        step_up_token: undefined
      },
      Number.isFinite(canonicalTimestamp) ? canonicalTimestamp : nowMs,
      canonicalNonce
    );
    const transactionBindingHash = createHash("sha256").update(canonicalForStepUp).digest("hex");
    authorizationContext.transaction_binding_hash = transactionBindingHash;
    const bindingValidation = await bindingValidationService.validate({
      user_id: optionalString(authorizationContext.user_id),
      session_id: optionalString(authorizationContext.session_id),
      device_id: optionalString(authorizationContext.device_id),
      channel: optionalString(authorizationContext.channel),
      tpm_key_id: optionalString(readClientContextString(params.body, "tpm_key_id")),
      tpm_attestation: optionalString(readClientContextString(params.body, "tpm_attestation")),
      environment
    });
    const stepUpValidation = await stepUpTokenService.validate({
      token: authorizationContext.step_up_token,
      user_id: optionalString(authorizationContext.user_id),
      transaction_binding_hash: transactionBindingHash,
      profile,
      service_id: serviceConfig?.service_id
    });

    const enforcement = await enforcementEngine.enforce({
      route: params.routePath,
      profile,
      timestampMsNow: nowMs,
      headers: {
        signature: signatureHeader,
        timestamp: timestampHeader,
        nonce: nonceHeader,
        algorithm: algHeader
      },
      canonicalPayload,
      bodyTimestamp: profileRequiresBodyTimestamp(profile) ? Number(params.body.timestamp) : undefined,
      bodyNonce: profileRequiresBodyTimestamp(profile) ? String(params.body.nonce) : undefined,
      serviceConfig,
      policyMode,
      policyResult: policy,
      env,
      authorizationContext,
      authorizationValidators: {
        identityBinding: { passed: bindingValidation.identity.passed, reason: bindingValidation.identity.reason },
        sessionBinding: { passed: bindingValidation.session.passed, reason: bindingValidation.session.reason },
        deviceBinding: { passed: bindingValidation.device.passed, reason: bindingValidation.device.reason },
        stepUp: { valid: stepUpValidation.valid, reason: stepUpValidation.reason }
      }
    });

    return {
      transactionId,
      nowIso,
      enforcement,
      serviceConfig,
      policyMode,
      bodyAmount: Number(params.body.amount ?? 0),
      bodyBeneficiary: String(params.body.beneficiary ?? params.body.beneficiary_id ?? params.body.payee_name ?? params.body.card_holder ?? ""),
      bodyAccount: String(params.body.account ?? params.body.payer_account ?? params.body.upi_id ?? params.body.card_last4 ?? ""),
      rawHeaders: {
        signature: signatureHeader,
        timestamp: timestampHeader,
        nonce: nonceHeader,
        algorithm: algHeader
      },
      authorizationContext,
      canonicalHash,
      bindingValidation,
      stepUpValidation
    };
  }

  function signForProfile(input: {
    profile: ProtectedProfile;
    payload: Record<string, unknown>;
    algorithm: "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid";
    timestamp?: number;
    nonce?: string;
  }) {
    const timestamp = input.timestamp ?? Date.now();
    const nonce = input.nonce ?? randomUUID();
    const signedPayload = {
      ...input.payload,
      timestamp,
      nonce
    };
    const canonical = canonicalizeForProfile(input.profile, signedPayload, timestamp, nonce);

    let signature: string;
    if (input.algorithm === "hybrid") {
      const hmac = cryptoServices.signatureProvider.signCanonical(canonical, "hmac-sha256").signature;
      const mlDsa = cryptoServices.signatureProvider.signCanonical(canonical, "ml-dsa").signature;
      signature = `hmac=${hmac};ml-dsa=${mlDsa}`;
    } else {
      signature = cryptoServices.signatureProvider.signCanonical(canonical, input.algorithm).signature;
    }

    return {
      headers: {
        "content-type": "application/json",
        "x-qz-signature": signature,
        "x-qz-timestamp": String(timestamp),
        "x-qz-nonce": nonce,
        "x-qz-alg": input.algorithm
      },
      signedPayload
    };
  }

  app.get("/health", async () => ({
    status: "ok",
    service: "quantzen-middleware",
    demo_mode: env.DEMO_MODE,
    environment: env.QZ_ENVIRONMENT
  }));

  app.get("/healthz", async () => ({
    status: "ok",
    service: "quantzen-middleware",
    request_timeout_ms: env.QZ_REQUEST_TIMEOUT_MS,
    upstream_timeout_ms: env.QZ_UPSTREAM_TIMEOUT_MS
  }));

  app.get("/readyz", async (request, reply) => {
    const redisReady = await redis
      .ping()
      .then(() => true)
      .catch(() => false);
    const upstreamReady = await fetchWithTimeout(
      fetchImpl,
      `${env.PAYMENT_SERVICE_URL}/readyz`,
      { method: "GET", headers: { "x-request-id": String(request.id) } },
      env.QZ_UPSTREAM_TIMEOUT_MS
    )
      .then((response) => response.ok)
      .catch(() => false);
    const circuit = upstreamCircuitBreaker.snapshot();
    const ready = redisReady && upstreamReady && circuit.state === "closed";
    if (!ready) {
      return reply.status(503).send({
        status: "not_ready",
        dependencies: {
          redis: redisReady ? "ok" : "failed",
          payment_service: upstreamReady ? "ok" : "failed",
          upstream_circuit: circuit.state
        }
      });
    }
    return {
      status: "ready",
      dependencies: {
        redis: "ok",
        payment_service: "ok",
        upstream_circuit: "closed"
      },
      metrics: runtimeMetrics
    };
  });

  app.get("/metrics", async () => {
    const auditStats = await auditLogService.stats();
    return {
      service: "quantzen-middleware",
      timestamp: new Date().toISOString(),
      http_requests_total: runtimeMetrics.requestsTotal,
      http_errors_total: runtimeMetrics.errorsTotal,
      rate_limited_total: runtimeMetrics.rateLimitedTotal,
      upstream_timeouts_total: runtimeMetrics.upstreamTimeoutsTotal,
      upstream_circuit_open_total: runtimeMetrics.upstreamCircuitOpenTotal,
      audit_stats: auditStats
    };
  });

  if (env.DEMO_MODE) {
    registerFrontendCompatRoutes(app);
    registerDemoCustomerRoutes(app, env);
  }

  app.post("/api/session/init", async (request, reply) => {
    if (!env.DEMO_MODE) {
      return reply.status(403).send({
        error: "demo_mode_disabled",
        reason: "Session bootstrap endpoint is disabled when DEMO_MODE=false",
        decision: "blocked",
        request_id: String(request.id),
        timestamp: new Date().toISOString()
      });
    }
    const body = (request.body ?? {}) as { user_id?: string; channel?: string; device_id?: string };
    const userId = body.user_id?.trim();
    const environment = env.QZ_ENVIRONMENT;
    const identity = userId ? identityRegistry.getByUserId(userId, environment) : undefined;
    const resolvedDeviceId =
      body.device_id?.trim() || (identity?.linked_device_ids.length ? identity.linked_device_ids[0] : undefined);
    if (!userId || !identity) {
      return {
        error: "identity_not_found",
        note: "Session bootstrap requires a registered local-demo identity."
      };
    }
    if (identity.user_status !== "active") {
      return {
        error: "identity_inactive",
        note: "Session bootstrap blocked because identity is inactive."
      };
    }
    if (!resolvedDeviceId) {
      return {
        error: "device_not_registered",
        note: "Session bootstrap requires a linked registered device."
      };
    }
    const device = deviceRegistry.getByDeviceId(resolvedDeviceId, environment);
    if (!device || device.status !== "active") {
      return {
        error: "device_not_registered",
        note: "Session bootstrap requires an active registered device."
      };
    }
    const session = await sessionContextService.init({
      user_id: userId,
      channel: body.channel,
      device_id: resolvedDeviceId
    });
    deviceRegistry.touch(device.device_id, environment);
    return {
      session,
      identity_summary: {
        user_id: identity.user_id,
        user_key_id: identity.user_key_id
      },
      device_summary: {
        device_id: device.device_id,
        tpm_key_id: device.tpm_key_id,
        tpm_attestation: device.tpm_attestation
      },
      note: "Local-demo session bootstrap for binding context. Identity/device checks are structural and not full IAM/TPM attestation."
    };
  });

  app.get("/api/identities", async (request) => {
    const environment = (request.query as { environment?: DeploymentEnvironment }).environment ?? env.QZ_ENVIRONMENT;
    return { users: identityRegistry.list(environment) };
  });

  app.get("/api/devices", async (request) => {
    const environment = (request.query as { environment?: DeploymentEnvironment }).environment ?? env.QZ_ENVIRONMENT;
    return { devices: deviceRegistry.list(environment) };
  });

  app.get("/api/sessions", async () => ({
    sessions: await sessionContextService.list()
  }));

  app.post("/api/stepup/prepare", async (request, reply) => {
    const body = (request.body ?? {}) as {
      profile?: ProtectedProfile;
      payload?: Record<string, unknown>;
      timestamp?: number;
      nonce?: string;
      environment?: DeploymentEnvironment;
      service_hint?: string;
    };
    const profile = body.profile ?? "netbanking-transfer-v1";
    const routePath = profileToRoute[profile];
    const payload = body.payload ?? {};
    let validated: Record<string, unknown>;
    try {
      validated = validateBodyForProfile(profile, {
        ...payload,
        ...(profileRequiresBodyTimestamp(profile)
          ? {
              timestamp: body.timestamp ?? Date.now(),
              nonce: body.nonce ?? randomUUID()
            }
          : {})
      });
    } catch (error) {
      return reply.status(400).send({
        error: "invalid_step_up_prepare_payload",
        reason: error instanceof Error ? error.message : "payload_validation_failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const timestamp = body.timestamp ?? Number(validated.timestamp ?? Date.now());
    const nonce = body.nonce ?? String(validated.nonce ?? randomUUID());
    const canonicalForStepUp = canonicalizeForProfile(
      profile,
      {
        ...validated,
        step_up_token: undefined
      },
      timestamp,
      nonce
    );
    const transaction_binding_hash = createHash("sha256").update(canonicalForStepUp).digest("hex");
    const serviceConfig = serviceRegistry.resolve(routePath, body.environment ?? env.QZ_ENVIRONMENT, body.service_hint);
    const threshold = serviceConfig?.authorization_requirements.require_step_up_for_amount_over;
    const amount = Number(validated.amount ?? 0);

    return {
      profile,
      route_path: routePath,
      timestamp,
      nonce,
      transaction_binding_hash,
      step_up_required: typeof threshold === "number" ? amount > threshold : false,
      step_up_threshold: threshold
    };
  });

  app.post("/api/stepup/issue", async (request, reply) => {
    const body = (request.body ?? {}) as {
      user_id?: string;
      transaction_binding_hash?: string;
      profile?: string;
      service_id?: string;
      purpose?: string;
      ttl_seconds?: number;
    };

    if (!body.user_id || !body.transaction_binding_hash || !body.profile) {
      return reply.status(400).send({
        error: "invalid_step_up_request",
        reason: "user_id, transaction_binding_hash, and profile are required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const token = await stepUpTokenService.issue({
      user_id: body.user_id,
      transaction_binding_hash: body.transaction_binding_hash,
      profile: body.profile,
      service_id: body.service_id,
      purpose: body.purpose,
      ttl_seconds: body.ttl_seconds
    });
    logSensitiveAction(request.id, "stepup.issue", {
      user_id: body.user_id,
      profile: body.profile,
      service_id: body.service_id
    });
    return {
      token
    };
  });

  app.get("/api/stepup/tokens", async () => ({
    tokens: await stepUpTokenService.list()
  }));

  app.post("/api/sdk/sign", async (request, reply) => {
    if (!env.DEMO_MODE) {
      return reply.status(403).send({
        error: "sdk_signing_disabled",
        reason: "SDK signing endpoint is disabled when DEMO_MODE=false",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const body = request.body as {
      profile?: ProtectedProfile;
      payload?: Record<string, unknown>;
      algorithm?: "hmac-sha256" | "rsa" | "ml-dsa" | "hybrid";
      timestamp?: number;
      nonce?: string;
    };

    if (!body?.profile || !body?.payload || !body?.algorithm) {
      return reply.status(400).send({
        error: "invalid_sign_request",
        reason: "profile, payload, and algorithm are required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const profile = body.profile;
    if (!profile || !profileToRoute[profile]) {
      return reply.status(400).send({
        error: "invalid_sign_request",
        reason: "Unsupported profile",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    try {
      const validated = validateBodyForProfile(profile, {
        ...body.payload,
        ...(profileRequiresBodyTimestamp(profile) ? { timestamp: body.timestamp ?? Date.now(), nonce: body.nonce ?? randomUUID() } : {})
      });
      const signing = signForProfile({
        profile,
        payload: validated,
        algorithm: body.algorithm,
        timestamp: body.timestamp,
        nonce: body.nonce
      });
      return reply.send({
        headers: signing.headers,
        signed_payload: signing.signedPayload
      });
    } catch (error) {
      return reply.status(400).send({
        error: "signing_failed",
        reason: error instanceof Error ? error.message : "signing_failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.post("/internal/enforce", async (request, reply) => {
    const internalToken = readHeader(request.headers as Record<string, unknown>, "x-qz-internal-token").value;
    if (!internalToken || internalToken !== env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
      return reply.status(401).send({
        error: "unauthorized_internal_request",
        reason: "Valid x-qz-internal-token is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const payload = request.body as {
      method?: string;
      path?: string;
      headers?: Record<string, unknown>;
      body?: unknown;
      environment?: DeploymentEnvironment;
      service_hint?: string;
    };

    if (!payload?.path || !payload?.headers || payload.body === undefined) {
      return reply.status(400).send({
        error: "invalid_internal_payload",
        reason: "path, headers, and body are required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    let profile: ProtectedProfile | undefined;
    try {
      profile = resolveProfileFromPath(payload.path);
      if (!profile) {
        throw new Error("unsupported_route");
      }
      const body = validateBodyForProfile(profile, payload.body);
      const evaluated = await evaluateProtectedRequest({
        routePath: payload.path,
        body,
        headers: payload.headers,
        environment: payload.environment,
        serviceHint: payload.service_hint
      });
      const lifecycleHistory = buildLifecycleHistory(evaluated.nowIso, {
        integrityHeadersPresent: evaluated.enforcement.integrityHeadersPresent,
        integrityPassed: evaluated.enforcement.integrityPassed,
        authorizationPassed: evaluated.enforcement.authorizationPassed,
        blocked: !evaluated.enforcement.allow
      });

      await appendAudit({
        audit_version: "2.0.0",
        transaction_id: evaluated.transactionId,
        created_at: evaluated.nowIso,
        route: payload.path,
        profile,
        event_type: evaluated.enforcement.allow
          ? evaluated.enforcement.wouldBlock
            ? classifyEventType(evaluated.enforcement.reason.replace(/^monitor_only:/, ""))
            : "verification_success"
          : classifyEventType(
              evaluated.enforcement.error === "authorization_failed" ? evaluated.enforcement.reason : evaluated.enforcement.error
            ),
        service_id: evaluated.serviceConfig?.service_id,
        service_name: evaluated.serviceConfig?.service_name,
        environment: payload.environment ?? env.QZ_ENVIRONMENT,
        amount: evaluated.bodyAmount,
        transaction_payload: body,
        beneficiary: evaluated.bodyBeneficiary,
        account: evaluated.bodyAccount,
        signature_valid: evaluated.enforcement.signatureValid,
        algorithm_used: evaluated.enforcement.algorithmUsed,
        signature_type: evaluated.enforcement.signatureType,
        verification_time_ms: evaluated.enforcement.verificationTimeMs,
        nonce_status: evaluated.enforcement.nonceStatus,
        replay_detected: evaluated.enforcement.replayDetected,
        timestamp_delta_ms: evaluated.enforcement.timestampDeltaMs,
        policy_mode: evaluated.enforcement.policyMode,
        integrity_headers_present: evaluated.enforcement.integrityHeadersPresent,
        policy_result: {
          matched_rules: evaluated.enforcement.policyResult.matchedRules,
          signature_required: evaluated.enforcement.policyResult.signatureRequired,
          allowed: evaluated.enforcement.policyResult.allowed,
          reason: evaluated.enforcement.policyResult.reason
        },
        enforcement_mode: evaluated.enforcement.enforcementMode,
        decision: evaluated.enforcement.allow ? "allow" : "block",
        would_block: evaluated.enforcement.wouldBlock,
        pqc_required: Boolean(evaluated.serviceConfig?.pqc_required),
        pqc_verified: evaluated.enforcement.pqcVerified,
        integrity_passed: evaluated.enforcement.integrityPassed,
        authorization_passed: evaluated.enforcement.authorizationPassed,
        authorization_reason: evaluated.enforcement.authorizationReason,
        identity_binding_passed: evaluated.enforcement.identityBindingPassed,
        session_binding_passed: evaluated.enforcement.sessionBindingPassed,
        device_binding_passed: evaluated.enforcement.deviceBindingPassed,
        step_up_passed: evaluated.enforcement.stepUpPassed,
        attempted_algorithm: evaluated.enforcement.attemptedAlgorithm,
        required_algorithm_policy: evaluated.enforcement.requiredAlgorithms,
        downgrade_attempt: evaluated.enforcement.downgradeAttempt,
        pqc_policy_evasion_attempt: evaluated.enforcement.pqcPolicyEvasionAttempt,
        user_id: evaluated.authorizationContext.user_id,
        session_id: evaluated.authorizationContext.session_id,
        device_id: evaluated.authorizationContext.device_id,
        channel: evaluated.authorizationContext.channel,
        lifecycle_state: evaluated.enforcement.allow ? "AUTHORIZED" : "BLOCKED",
        lifecycle_history: lifecycleHistory,
        rejection_reason: evaluated.enforcement.allow
          ? evaluated.enforcement.wouldBlock
            ? evaluated.enforcement.reason.replace(/^monitor_only:/, "")
            : undefined
          : evaluated.enforcement.error === "authorization_failed"
            ? evaluated.enforcement.reason
            : evaluated.enforcement.error ?? "blocked",
        reason: evaluated.enforcement.allow
          ? evaluated.enforcement.reason
          : evaluated.enforcement.error === "authorization_failed"
            ? evaluated.enforcement.reason
            : evaluated.enforcement.error ?? "blocked",
        metadata: {
          nonce: evaluated.rawHeaders.nonce ? String(evaluated.rawHeaders.nonce) : undefined,
          timestamp: evaluated.rawHeaders.timestamp ? Number(evaluated.rawHeaders.timestamp) : undefined,
          algorithm: evaluated.rawHeaders.algorithm ? String(evaluated.rawHeaders.algorithm) : undefined,
          key_metadata: evaluated.enforcement.keyMetadata,
          hybrid_components: evaluated.enforcement.hybridComponentResults,
          pqc_verified: evaluated.enforcement.pqcVerified,
          monitor_only: evaluated.enforcement.monitorOnly,
          canonical_hash: evaluated.canonicalHash,
          ...buildBindingMetadata({
            authorizationContext: evaluated.authorizationContext,
            bindingValidation: evaluated.bindingValidation,
            stepUpReason: evaluated.stepUpValidation.reason,
            bodyAmount: evaluated.bodyAmount,
            serviceConfig: evaluated.serviceConfig
          }),
          client_context:
            body.client_context && typeof body.client_context === "object"
              ? (body.client_context as Record<string, unknown>)
              : undefined,
          correlation_events: [evaluated.enforcement.reason]
        }
      });

      return reply.send({
        decision: evaluated.enforcement.allow ? "allow" : "block",
        transaction_id: evaluated.transactionId,
        error: evaluated.enforcement.allow ? undefined : evaluated.enforcement.error ?? "blocked",
        reason: evaluated.enforcement.allow ? evaluated.enforcement.reason : evaluated.enforcement.error ?? "blocked",
        metadata: {
          route: payload.path,
          profile,
          algorithm: evaluated.enforcement.algorithmUsed,
          integrity_result: evaluated.enforcement.integrityResult,
          integrity_passed: evaluated.enforcement.integrityPassed,
          authorization_result: evaluated.enforcement.authorizationResult,
          authorization_passed: evaluated.enforcement.authorizationPassed,
          authorization_reason: evaluated.enforcement.authorizationReason,
          identity_binding_passed: evaluated.enforcement.identityBindingPassed,
          session_binding_passed: evaluated.enforcement.sessionBindingPassed,
          device_binding_passed: evaluated.enforcement.deviceBindingPassed,
          step_up_passed: evaluated.enforcement.stepUpPassed,
          downgrade_attempt: evaluated.enforcement.downgradeAttempt,
          pqc_policy_evasion_attempt: evaluated.enforcement.pqcPolicyEvasionAttempt,
          pqc_verified: evaluated.enforcement.pqcVerified,
          device_identity: {
            device_id: evaluated.bindingValidation.device.device?.device_id,
            tpm_key_id: evaluated.bindingValidation.device.device?.tpm_key_id,
            tpm_attestation: evaluated.bindingValidation.device.device?.tpm_attestation
          },
          enforcement_mode: evaluated.enforcement.enforcementMode,
          would_block: evaluated.enforcement.wouldBlock,
          lifecycle_state: evaluated.enforcement.allow ? "AUTHORIZED" : "BLOCKED",
          receipt_candidate: evaluated.enforcement.allow && evaluated.enforcement.authorizationPassed,
          key_ids: evaluated.enforcement.keyMetadata.map((entry) => String(entry.key_id ?? "unknown"))
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "internal_enforcement_failed";
      if (message.startsWith("invalid_payload:")) {
        const [, reason] = message.split(":", 2);
        return reply.status(400).send({
          error: "invalid_payload",
          reason,
          decision: "blocked",
          transaction_id: randomUUID(),
          timestamp: new Date().toISOString()
        });
      }
      if (message === "unsupported_route") {
        return reply.status(404).send({
          error: "unsupported_route",
          reason: "Route is not managed by QuantZen enforcement",
          decision: "blocked",
          transaction_id: randomUUID(),
          timestamp: new Date().toISOString()
        });
      }

      app.log.error(error, "internal enforcement failure");
      return reply.status(500).send({
        error: "internal_enforcement_error",
        reason: "Failed to evaluate request",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.get("/internal/config/snapshot", async (request, reply) => {
    const internalToken = readHeader(request.headers as Record<string, unknown>, "x-qz-internal-token").value;
    if (!internalToken || internalToken !== env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
      return reply.status(401).send({
        error: "unauthorized_internal_request",
        reason: "Valid x-qz-internal-token is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    const environment = (request.query as { environment?: DeploymentEnvironment }).environment ?? env.QZ_ENVIRONMENT;
    const services = serviceRegistry.list(environment).map((service) => ({
      service_id: service.service_id,
      service_name: service.service_name,
      route_prefix: service.route_prefix,
      environment: service.environment,
      enforcement_mode: service.enforcement_mode,
      pqc_required: service.pqc_required,
      allowed_algorithms: service.allowed_algorithms,
      required_profile: service.required_profile,
      channel_type: service.channel_type,
      policy_id: service.policy_id,
      hybrid_required_components: service.hybrid_required_components,
      authorization_requirements: service.authorization_requirements,
      protection_enabled: service.protection_enabled,
      updated_at: service.updated_at
    }));
    return reply.send({
      snapshot_version: "1.0.0",
      generated_at: new Date().toISOString(),
      environment,
      services
    });
  });

  app.post("/internal/transactions/executed", async (request, reply) => {
    const internalToken = readHeader(request.headers as Record<string, unknown>, "x-qz-internal-token").value;
    if (!internalToken || internalToken !== env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
      return reply.status(401).send({
        error: "unauthorized_internal_request",
        reason: "Valid x-qz-internal-token is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const body = request.body as { transaction_id?: string };
    if (!body?.transaction_id) {
      return reply.status(400).send({
        error: "invalid_internal_payload",
        reason: "transaction_id is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const record = await auditLogService.getLatestByTransactionId(body.transaction_id);
    if (!record) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Transaction ${body.transaction_id} not found`,
        decision: "blocked",
        transaction_id: body.transaction_id,
        timestamp: new Date().toISOString()
      });
    }

    const now = new Date().toISOString();
    const nextHistory = appendLifecycle(record.lifecycle_history ?? [], "EXECUTED", now, "upstream_accepted");
    const patched = await auditLogService.patchByTransactionId(body.transaction_id, {
      lifecycle_state: "EXECUTED",
      lifecycle_history: nextHistory
    });
    if (patched && patched.authorization_passed) {
      const issued = await receiptService.issueFromAudit(patched, "EXECUTED");
      await auditLogService.patchByTransactionId(body.transaction_id, { receipt_id: issued.receipt_id });
      return reply.send({ ok: true, receipt_id: issued.receipt_id, lifecycle_state: "EXECUTED" });
    }

    return reply.send({ ok: true, lifecycle_state: "EXECUTED" });
  });

  app.post("/internal/transactions/status", async (request, reply) => {
    const internalToken = readHeader(request.headers as Record<string, unknown>, "x-qz-internal-token").value;
    if (!internalToken || internalToken !== env.QZ_INTERNAL_ENFORCEMENT_TOKEN) {
      return reply.status(401).send({
        error: "unauthorized_internal_request",
        reason: "Valid x-qz-internal-token is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const body = request.body as {
      transaction_id?: string;
      status?: "PENDING" | "SUCCESS" | "FAILED";
      metadata?: Record<string, unknown>;
    };
    if (!body?.transaction_id || !body.status) {
      return reply.status(400).send({
        error: "invalid_internal_payload",
        reason: "transaction_id and status are required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const record = await auditLogService.getLatestByTransactionId(body.transaction_id);
    if (!record) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Transaction ${body.transaction_id} not found`,
        decision: "blocked",
        transaction_id: body.transaction_id,
        timestamp: new Date().toISOString()
      });
    }

    const now = new Date().toISOString();
    if (body.status === "SUCCESS") {
      const nextHistory = appendLifecycle(record.lifecycle_history ?? [], "EXECUTED", now, "provider_success");
      const patched = await auditLogService.patchByTransactionId(body.transaction_id, {
        lifecycle_state: "EXECUTED",
        lifecycle_history: nextHistory,
        metadata: {
          ...record.metadata,
          provider_status: body.status,
          provider_update_at: now,
          provider_metadata: body.metadata
        }
      });
      if (patched && patched.authorization_passed) {
        const issued = await receiptService.issueFromAudit(patched, "EXECUTED");
        await auditLogService.patchByTransactionId(body.transaction_id, { receipt_id: issued.receipt_id });
        return reply.send({ ok: true, receipt_id: issued.receipt_id, lifecycle_state: "EXECUTED" });
      }
      return reply.send({ ok: true, lifecycle_state: "EXECUTED" });
    }

    if (body.status === "FAILED") {
      const nextHistory = appendLifecycle(record.lifecycle_history ?? [], "FAILED", now, "provider_failed");
      await auditLogService.patchByTransactionId(body.transaction_id, {
        lifecycle_state: "FAILED",
        lifecycle_history: nextHistory,
        rejection_reason: "provider_failed",
        reason: "provider_failed",
        metadata: {
          ...record.metadata,
          provider_status: body.status,
          provider_update_at: now,
          provider_metadata: body.metadata
        }
      });
      return reply.send({ ok: true, lifecycle_state: "FAILED" });
    }

    await auditLogService.patchByTransactionId(body.transaction_id, {
      metadata: {
        ...record.metadata,
        provider_status: body.status,
        provider_update_at: now,
        provider_metadata: body.metadata
      }
    });
    return reply.send({ ok: true, lifecycle_state: record.lifecycle_state });
  });

  app.get("/api/audit/logs", async () => ({ logs: await auditLogService.list(), stats: await auditLogService.stats() }));
  app.get("/api/audit/report", async () => auditLogService.report());
  app.get("/api/audit/export", async () => ({ version: "2.0.0", events: await auditLogService.list() }));
  app.get("/api/receipts/:transactionId", async (request, reply) => {
    const { transactionId } = request.params as { transactionId: string };
    const receipt = await receiptService.getByTransactionId(transactionId);
    if (!receipt) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Receipt for transaction ${transactionId} not found`,
        transaction_id: transactionId,
        timestamp: new Date().toISOString()
      });
    }
    return receipt;
  });
  app.get("/api/crypto/capabilities", async () => ({ capabilities: cryptoServices.capabilities }));
  app.get("/api/keys", async (request) => {
    const environment = (request.query as { environment?: DeploymentEnvironment }).environment;
    return { keys: keyRegistry.list(environment ?? env.QZ_ENVIRONMENT) };
  });
  app.get("/api/keys/:keyId", async (request, reply) => {
    const { keyId } = request.params as { keyId: string };
    const key = keyRegistry.getById(keyId);
    if (!key) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Key ${keyId} not found`,
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    return key;
  });
  app.put("/api/keys/:keyId/status", async (request, reply) => {
    if (!requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to update key status",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    const { keyId } = request.params as { keyId: string };
    const { status } = request.body as { status: "active" | "inactive" | "deprecated" };
    try {
      const updated = keyRegistry.updateStatus(keyId, status);
      logSensitiveAction(request.id, "key.status.update", { key_id: keyId, status });
      return updated;
    } catch (error) {
      return reply.status(400).send({
        error: "invalid_key_status",
        reason: error instanceof Error ? error.message : "key_update_failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.get("/api/audit/logs/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const record = await auditLogService.getById(id);
    if (!record) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Audit log ${id} not found`,
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    return reply.send(record);
  });

  app.get("/api/transactions/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const record = await auditLogService.getById(id);
    if (!record) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Transaction ${id} not found`,
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }

    const correlated = (await auditLogService.list())
      .filter((entry) => entry.transaction_id !== record.transaction_id && entry.reason === record.reason)
      .slice(0, 10)
      .map((entry) => ({ id: entry.id, transaction_id: entry.transaction_id, reason: entry.reason, received_at: entry.received_at }));

    return reply.send({
      ...record,
      receipt: record.receipt_id ? await receiptService.getByTransactionId(record.transaction_id) : undefined,
      correlated_security_events: correlated
    });
  });

  app.get("/api/policies", async () => {
    return {
      ...policyService.getConfig(),
      policy_sets: policyService.getPolicySets()
    };
  });
  app.get("/api/policies/history", async () => ({ history: policyService.history() }));
  app.get("/api/policies/diagnostics", async () => {
    const services = serviceRegistry.list(env.QZ_ENVIRONMENT);
    return policyService.diagnostics(services);
  });

  app.put("/api/policies", async (request, reply) => {
    if (!requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to update policy",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    try {
      const updated = policyService.updateConfig(request.body, {
        actor: "admin_api_key",
        environment: env.QZ_ENVIRONMENT,
        source: "policy_api"
      });
      logSensitiveAction(request.id, "policy.update");
      return reply.send(updated);
    } catch (error) {
      return reply.status(400).send({
        error: "invalid_policy_config",
        reason: error instanceof Error ? error.message : "failed_to_update_policy",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.post("/api/policies/rollback", async (request, reply) => {
    if (!requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to rollback policy",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    const historyId = optionalString((request.body as Record<string, unknown>)?.history_id);
    if (!historyId) {
      return reply.status(400).send({
        error: "invalid_rollback_request",
        reason: "history_id is required",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    try {
      const updated = policyService.rollbackTo(historyId, {
        actor: "admin_api_key",
        environment: env.QZ_ENVIRONMENT,
        source: "policy_rollback_api"
      });
      logSensitiveAction(request.id, "policy.rollback", { history_id: historyId });
      return reply.send(updated);
    } catch (error) {
      return reply.status(400).send({
        error: "policy_rollback_failed",
        reason: error instanceof Error ? error.message : "failed_to_rollback_policy",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.get("/api/services", async (request) => {
    const environment = (request.query as { environment?: DeploymentEnvironment }).environment;
    return { services: serviceRegistry.list(environment) };
  });
  app.get("/api/services/history", async () => ({ history: serviceRegistry.history() }));
  app.get("/api/services/posture", async () => {
    const services = serviceRegistry.list(env.QZ_ENVIRONMENT);
    const by_channel = services.reduce<Record<string, number>>((acc, service) => {
      const key = service.channel_type ?? "GENERIC";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    return {
      total: services.length,
      enforce: services.filter((entry) => entry.enforcement_mode === "enforce").length,
      monitor: services.filter((entry) => entry.enforcement_mode === "monitor").length,
      disabled: services.filter((entry) => entry.enforcement_mode === "disabled").length,
      pqc_enforced: services.filter((entry) => entry.pqc_required).length,
      user_bound_required: services.filter((entry) => entry.authorization_requirements.require_user_context).length,
      step_up_enabled: services.filter((entry) => typeof entry.authorization_requirements.require_step_up_for_amount_over === "number").length,
      by_channel
    };
  });

  app.post("/api/services", async (request, reply) => {
    if (protectControlPlane && !requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to create a service",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    try {
      const created = serviceRegistry.create(request.body, "service_api");
      logSensitiveAction(request.id, "service.create", { service_id: created.service_id });
      return reply.status(201).send(created);
    } catch (error) {
      return reply.status(400).send({
        error: "invalid_service_config",
        reason: error instanceof Error ? error.message : "service_create_failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.put("/api/services/:serviceId", async (request, reply) => {
    if (protectControlPlane && !requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to update a service",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    try {
      const { serviceId } = request.params as { serviceId: string };
      const updated = serviceRegistry.update(serviceId, request.body, "service_api");
      logSensitiveAction(request.id, "service.update", { service_id: serviceId });
      return reply.send(updated);
    } catch (error) {
      return reply.status(400).send({
        error: "invalid_service_config",
        reason: error instanceof Error ? error.message : "service_update_failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
  });

  app.delete("/api/services/:serviceId", async (request, reply) => {
    if (protectControlPlane && !requireAdminApiKey(request.headers, env.QZ_ADMIN_API_KEY)) {
      return reply.status(401).send({
        error: "unauthorized",
        reason: "Valid x-qz-admin-key is required to delete a service",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    const { serviceId } = request.params as { serviceId: string };
    const removed = serviceRegistry.remove(serviceId, "service_api");
    if (!removed) {
      return reply.status(404).send({
        error: "not_found",
        reason: `Service ${serviceId} not found`,
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString()
      });
    }
    logSensitiveAction(request.id, "service.delete", { service_id: serviceId });
    return reply.status(204).send();
  });

  app.post("/api/payment", async (request, reply) => {
    const parsedBody = transactionPayloadSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "Payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/payment",
      profile: "payment-v1",
      businessBody: body,
      upstreamPath: "/api/payment"
    });
  });

  app.post("/api/netbanking/transfer", async (request, reply) => {
    const parsedBody = netbankingTransferSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "Netbanking transfer payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/netbanking/transfer",
      profile: "netbanking-transfer-v1",
      businessBody: body,
      upstreamPath: "/api/netbanking/transfer"
    });
  });

  app.post("/api/upi/pay", async (request, reply) => {
    const parsedBody = upiPaymentSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "UPI payment payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/upi/pay",
      profile: "upi-payment-v1",
      businessBody: body,
      upstreamPath: "/api/upi/pay"
    });
  });

  app.post("/api/upi/create", async (request, reply) => {
    const parsedBody = upiPaymentSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "UPI payment payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/upi/create",
      profile: "upi-payment-v1",
      businessBody: body,
      upstreamPath: "/api/upi/create"
    });
  });

  app.get("/api/upi/status/:transactionId", async (request, reply) => {
    const { transactionId } = request.params as { transactionId: string };
    const circuit = upstreamCircuitBreaker.snapshot();
    if (circuit.state === "open") {
      runtimeMetrics.upstreamCircuitOpenTotal += 1;
      return reply.status(503).send({
        error: "upstream_circuit_open",
        reason: "payment_service_temporarily_unavailable",
        retry_after_ms: circuit.retryAfterMs,
        transaction_id: transactionId,
        timestamp: new Date().toISOString()
      });
    }
    try {
      const upstream = await fetchWithTimeout(
        fetchImpl,
        `${env.PAYMENT_SERVICE_URL}/api/upi/status/${encodeURIComponent(transactionId)}`,
        {
          method: "GET",
          headers: {
            "x-qz-internal-token": env.QZ_INTERNAL_ENFORCEMENT_TOKEN,
            "x-request-id": String(request.id)
          }
        },
        env.QZ_UPSTREAM_TIMEOUT_MS
      );
      const responseBody = await upstream.json().catch(() => ({}));
      if (upstream.status >= 500) {
        upstreamCircuitBreaker.onFailure();
      } else {
        upstreamCircuitBreaker.onSuccess();
      }
      return reply.status(upstream.status).send(responseBody);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        runtimeMetrics.upstreamTimeoutsTotal += 1;
      }
      upstreamCircuitBreaker.onFailure();
      app.log.error(error, "upi status fetch failed");
      return reply.status(502).send({
        error: "upstream_unavailable",
        reason: "Failed to fetch UPI status from payment-service",
        transaction_id: transactionId,
        timestamp: new Date().toISOString()
      });
    }
  });

  app.post("/api/card/credit/pay", async (request, reply) => {
    const parsedBody = cardPaymentSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "Credit card payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/card/credit/pay",
      profile: "card-credit-v1",
      businessBody: body,
      upstreamPath: "/api/card/credit/pay"
    });
  });

  app.post("/api/card/debit/pay", async (request, reply) => {
    const parsedBody = cardPaymentSchema.safeParse(request.body);
    if (!parsedBody.success) {
      return reply.status(400).send({
        error: "invalid_payload",
        reason: "Debit card payload validation failed",
        decision: "blocked",
        transaction_id: randomUUID(),
        timestamp: new Date().toISOString(),
        details: parsedBody.error.flatten()
      });
    }

    const body = parsedBody.data;
    return processProtectedTransaction({
      request,
      reply,
      routePath: "/api/card/debit/pay",
      profile: "card-debit-v1",
      businessBody: body,
      upstreamPath: "/api/card/debit/pay"
    });
  });

  return app;

  async function processProtectedTransaction(params: {
    request: { headers: Record<string, unknown> };
    reply: {
      status(code: number): { send(payload: unknown): unknown };
      send(payload: unknown): unknown;
    };
    routePath: string;
    profile: ProtectedProfile;
    businessBody: Record<string, unknown>;
    upstreamPath: string;
  }) {
    const evaluated = await evaluateProtectedRequest({
      routePath: params.routePath,
      body: params.businessBody,
      headers: params.request.headers,
      environment: env.QZ_ENVIRONMENT
    });
    const { enforcement, serviceConfig } = evaluated;
    const lifecycleBase = buildLifecycleHistory(evaluated.nowIso, {
      integrityHeadersPresent: enforcement.integrityHeadersPresent,
      integrityPassed: enforcement.integrityPassed,
      authorizationPassed: enforcement.authorizationPassed,
      blocked: !enforcement.allow
    });

    if (!enforcement.allow) {
      await appendAudit({
        audit_version: "2.0.0",
        transaction_id: evaluated.transactionId,
        created_at: evaluated.nowIso,
        route: params.routePath,
        profile: params.profile,
        event_type: classifyEventType(enforcement.error === "authorization_failed" ? enforcement.reason : enforcement.error),
        service_id: serviceConfig?.service_id,
        service_name: serviceConfig?.service_name,
        environment: env.QZ_ENVIRONMENT,
        amount: evaluated.bodyAmount,
        transaction_payload: params.businessBody,
        beneficiary: evaluated.bodyBeneficiary,
        account: evaluated.bodyAccount,
        signature_valid: enforcement.signatureValid,
        algorithm_used: enforcement.algorithmUsed,
        signature_type: enforcement.signatureType,
        verification_time_ms: enforcement.verificationTimeMs,
        nonce_status: enforcement.nonceStatus,
        replay_detected: enforcement.replayDetected,
        timestamp_delta_ms: enforcement.timestampDeltaMs,
        policy_mode: evaluated.policyMode,
        integrity_headers_present: enforcement.integrityHeadersPresent,
        policy_result: {
          matched_rules: enforcement.policyResult.matchedRules,
          signature_required: enforcement.policyResult.signatureRequired,
          allowed: enforcement.policyResult.allowed,
          reason: enforcement.policyResult.reason
        },
        enforcement_mode: enforcement.enforcementMode,
        decision: "block",
        would_block: enforcement.wouldBlock,
        pqc_required: Boolean(serviceConfig?.pqc_required),
        pqc_verified: enforcement.pqcVerified,
        integrity_passed: enforcement.integrityPassed,
        authorization_passed: enforcement.authorizationPassed,
        authorization_reason: enforcement.authorizationReason,
        identity_binding_passed: enforcement.identityBindingPassed,
        session_binding_passed: enforcement.sessionBindingPassed,
        device_binding_passed: enforcement.deviceBindingPassed,
        step_up_passed: enforcement.stepUpPassed,
        attempted_algorithm: enforcement.attemptedAlgorithm,
        required_algorithm_policy: enforcement.requiredAlgorithms,
        downgrade_attempt: enforcement.downgradeAttempt,
        pqc_policy_evasion_attempt: enforcement.pqcPolicyEvasionAttempt,
        user_id: evaluated.authorizationContext.user_id,
        session_id: evaluated.authorizationContext.session_id,
        device_id: evaluated.authorizationContext.device_id,
        channel: evaluated.authorizationContext.channel,
        lifecycle_state: "BLOCKED",
        lifecycle_history: appendLifecycle(lifecycleBase, "BLOCKED", evaluated.nowIso, enforcement.error ?? "blocked"),
        rejection_reason: enforcement.error === "authorization_failed" ? enforcement.reason : enforcement.error ?? "blocked",
        reason: enforcement.error === "authorization_failed" ? enforcement.reason : enforcement.error ?? "blocked",
        metadata: {
          nonce: evaluated.rawHeaders.nonce ? String(evaluated.rawHeaders.nonce) : undefined,
          timestamp: evaluated.rawHeaders.timestamp ? Number(evaluated.rawHeaders.timestamp) : undefined,
          algorithm: evaluated.rawHeaders.algorithm ? String(evaluated.rawHeaders.algorithm) : undefined,
          key_metadata: enforcement.keyMetadata,
          hybrid_components: enforcement.hybridComponentResults,
          pqc_verified: enforcement.pqcVerified,
          monitor_only: enforcement.monitorOnly,
          canonical_hash: evaluated.canonicalHash,
          ...buildBindingMetadata({
            authorizationContext: evaluated.authorizationContext,
            bindingValidation: evaluated.bindingValidation,
            stepUpReason: evaluated.stepUpValidation.reason,
            bodyAmount: evaluated.bodyAmount,
            serviceConfig
          }),
          client_context:
            params.businessBody.client_context && typeof params.businessBody.client_context === "object"
              ? (params.businessBody.client_context as Record<string, unknown>)
              : undefined,
          correlation_events: [enforcement.error ?? "blocked"]
        }
      });

      return params.reply.status(401).send({
        error: enforcement.error,
        reason: enforcement.reason,
        decision: "blocked",
        transaction_id: evaluated.transactionId,
        timestamp: evaluated.nowIso,
        metadata: {
          route: params.routePath,
          profile: params.profile,
          algorithm: enforcement.algorithmUsed,
          integrity_result: enforcement.integrityResult,
          integrity_passed: enforcement.integrityPassed,
          authorization_result: enforcement.authorizationResult,
          authorization_passed: enforcement.authorizationPassed,
          authorization_reason: enforcement.authorizationReason,
          identity_binding_passed: enforcement.identityBindingPassed,
          session_binding_passed: enforcement.sessionBindingPassed,
          device_binding_passed: enforcement.deviceBindingPassed,
          step_up_passed: enforcement.stepUpPassed,
          downgrade_attempt: enforcement.downgradeAttempt,
          pqc_policy_evasion_attempt: enforcement.pqcPolicyEvasionAttempt,
          device_identity: {
            device_id: evaluated.bindingValidation.device.device?.device_id,
            tpm_key_id: evaluated.bindingValidation.device.device?.tpm_key_id,
            tpm_attestation: evaluated.bindingValidation.device.device?.tpm_attestation
          },
          policy_mode: enforcement.policyMode,
          integrity_headers_present: enforcement.integrityHeadersPresent,
          nonce_status: enforcement.nonceStatus,
          verification_time_ms: enforcement.verificationTimeMs,
          key_metadata: enforcement.keyMetadata,
          pqc_verified: enforcement.pqcVerified,
          enforcement_mode: enforcement.enforcementMode,
          would_block: enforcement.wouldBlock,
          lifecycle_state: "BLOCKED",
          hybrid_components: enforcement.hybridComponentResults
        }
      });
    }

    if (evaluated.authorizationContext.step_up_token && evaluated.stepUpValidation.valid && enforcement.authorizationPassed) {
      const consumed = await stepUpTokenService.validate({
        token: evaluated.authorizationContext.step_up_token,
        user_id: optionalString(evaluated.authorizationContext.user_id),
        transaction_binding_hash: evaluated.authorizationContext.transaction_binding_hash,
        profile: params.profile,
        service_id: serviceConfig?.service_id,
        consume: true
      });
      if (!consumed.valid) {
        return params.reply.status(401).send({
          error: "high_value_step_up_required",
          reason: consumed.reason,
          decision: "blocked",
          transaction_id: evaluated.transactionId,
          timestamp: evaluated.nowIso
        });
      }
    }

    const circuit = upstreamCircuitBreaker.snapshot();
    if (circuit.state === "open") {
      runtimeMetrics.upstreamCircuitOpenTotal += 1;
      return params.reply.status(503).send({
        error: "upstream_circuit_open",
        reason: "payment_service_temporarily_unavailable",
        retry_after_ms: circuit.retryAfterMs,
        decision: "blocked",
        transaction_id: evaluated.transactionId,
        timestamp: new Date().toISOString()
      });
    }

    try {
      const upstream = await fetchWithTimeout(
        fetchImpl,
        `${env.PAYMENT_SERVICE_URL}${params.upstreamPath}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-qz-transaction-id": evaluated.transactionId,
            "x-qz-internal-token": env.QZ_INTERNAL_ENFORCEMENT_TOKEN,
            "x-request-id": String(params.request.headers["x-request-id"] ?? randomUUID())
          },
          body: JSON.stringify(params.businessBody)
        },
        env.QZ_UPSTREAM_TIMEOUT_MS
      );
      const responseBody = await upstream.json().catch(() => ({}));
      if (upstream.status >= 500) {
        upstreamCircuitBreaker.onFailure();
      } else {
        upstreamCircuitBreaker.onSuccess();
      }
      const finalTransactionId = String(responseBody.transaction_id ?? evaluated.transactionId);
      const upstreamLifecycleState = deriveUpstreamLifecycleState(params.routePath, responseBody);
      const lifecycleHistory = appendLifecycle(
        lifecycleBase,
        upstreamLifecycleState,
        new Date().toISOString(),
        upstreamLifecycleState === "EXECUTED" ? "upstream_accepted" : "upstream_pending"
      );

      await appendAudit({
        audit_version: "2.0.0",
        transaction_id: finalTransactionId,
        created_at: evaluated.nowIso,
        route: params.routePath,
        profile: params.profile,
        event_type: enforcement.wouldBlock
          ? classifyEventType(enforcement.reason.replace(/^monitor_only:/, ""))
          : "verification_success",
        service_id: serviceConfig?.service_id,
        service_name: serviceConfig?.service_name,
        environment: env.QZ_ENVIRONMENT,
        amount: evaluated.bodyAmount,
        transaction_payload: params.businessBody,
        beneficiary: evaluated.bodyBeneficiary,
        account: evaluated.bodyAccount,
        signature_valid: enforcement.signatureValid,
        algorithm_used: enforcement.algorithmUsed,
        signature_type: enforcement.signatureType,
        verification_time_ms: enforcement.verificationTimeMs,
        nonce_status: enforcement.nonceStatus,
        replay_detected: enforcement.replayDetected,
        timestamp_delta_ms: enforcement.timestampDeltaMs,
        policy_mode: evaluated.policyMode,
        integrity_headers_present: enforcement.integrityHeadersPresent,
        policy_result: {
          matched_rules: enforcement.policyResult.matchedRules,
          signature_required: enforcement.policyResult.signatureRequired,
          allowed: enforcement.policyResult.allowed,
          reason: enforcement.policyResult.reason
        },
        enforcement_mode: enforcement.enforcementMode,
        decision: "allow",
        would_block: enforcement.wouldBlock,
        pqc_required: Boolean(serviceConfig?.pqc_required),
        pqc_verified: enforcement.pqcVerified,
        integrity_passed: enforcement.integrityPassed,
        authorization_passed: enforcement.authorizationPassed,
        authorization_reason: enforcement.authorizationReason,
        identity_binding_passed: enforcement.identityBindingPassed,
        session_binding_passed: enforcement.sessionBindingPassed,
        device_binding_passed: enforcement.deviceBindingPassed,
        step_up_passed: enforcement.stepUpPassed,
        attempted_algorithm: enforcement.attemptedAlgorithm,
        required_algorithm_policy: enforcement.requiredAlgorithms,
        downgrade_attempt: enforcement.downgradeAttempt,
        pqc_policy_evasion_attempt: enforcement.pqcPolicyEvasionAttempt,
        user_id: evaluated.authorizationContext.user_id,
        session_id: evaluated.authorizationContext.session_id,
        device_id: evaluated.authorizationContext.device_id,
        channel: evaluated.authorizationContext.channel,
        lifecycle_state: upstreamLifecycleState,
        lifecycle_history: lifecycleHistory,
        rejection_reason: enforcement.wouldBlock ? enforcement.reason.replace(/^monitor_only:/, "") : undefined,
        reason: enforcement.reason,
        metadata: {
          nonce: evaluated.rawHeaders.nonce ? String(evaluated.rawHeaders.nonce) : undefined,
          timestamp: evaluated.rawHeaders.timestamp ? Number(evaluated.rawHeaders.timestamp) : undefined,
          algorithm: evaluated.rawHeaders.algorithm ? String(evaluated.rawHeaders.algorithm) : undefined,
          key_metadata: enforcement.keyMetadata,
          hybrid_components: enforcement.hybridComponentResults,
          pqc_verified: enforcement.pqcVerified,
          monitor_only: enforcement.monitorOnly,
          canonical_hash: evaluated.canonicalHash,
          ...buildBindingMetadata({
            authorizationContext: evaluated.authorizationContext,
            bindingValidation: evaluated.bindingValidation,
            stepUpReason: evaluated.stepUpValidation.reason,
            bodyAmount: evaluated.bodyAmount,
            serviceConfig
          }),
          client_context:
            params.businessBody.client_context && typeof params.businessBody.client_context === "object"
              ? (params.businessBody.client_context as Record<string, unknown>)
              : undefined,
          correlation_events: [enforcement.reason]
        }
      });

      const created = await auditLogService.getLatestByTransactionId(finalTransactionId);
      let receiptId: string | undefined;
      if (created && created.authorization_passed && created.lifecycle_state === "EXECUTED") {
        const receipt = await receiptService.issueFromAudit(created, "EXECUTED");
        receiptId = receipt.receipt_id;
        await auditLogService.patchByTransactionId(finalTransactionId, { receipt_id: receipt.receipt_id });
      }

      return params.reply.status(upstream.status).send({
        ...responseBody,
        quantzen: {
          transaction_id: finalTransactionId,
          integrity_result: enforcement.integrityResult,
          integrity_passed: enforcement.integrityPassed,
          authorization_result: enforcement.authorizationResult,
          authorization_passed: enforcement.authorizationPassed,
          authorization_reason: enforcement.authorizationReason,
          identity_binding_passed: enforcement.identityBindingPassed,
          session_binding_passed: enforcement.sessionBindingPassed,
          device_binding_passed: enforcement.deviceBindingPassed,
          step_up_passed: enforcement.stepUpPassed,
          attempted_algorithm: enforcement.attemptedAlgorithm,
          required_algorithm_policy: enforcement.requiredAlgorithms,
          downgrade_attempt: enforcement.downgradeAttempt,
          pqc_policy_evasion_attempt: enforcement.pqcPolicyEvasionAttempt,
          device_identity: {
            device_id: evaluated.bindingValidation.device.device?.device_id,
            tpm_key_id: evaluated.bindingValidation.device.device?.tpm_key_id,
            tpm_attestation: evaluated.bindingValidation.device.device?.tpm_attestation
          },
          lifecycle_state: upstreamLifecycleState,
          receipt_id: receiptId
        }
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        runtimeMetrics.upstreamTimeoutsTotal += 1;
      }
      upstreamCircuitBreaker.onFailure();
      app.log.error(error, "upstream forwarding failed");
      await appendAudit({
        audit_version: "2.0.0",
        transaction_id: evaluated.transactionId,
        created_at: evaluated.nowIso,
        route: params.routePath,
        profile: params.profile,
        event_type: "verification_failure",
        service_id: serviceConfig?.service_id,
        service_name: serviceConfig?.service_name,
        environment: env.QZ_ENVIRONMENT,
        amount: evaluated.bodyAmount,
        transaction_payload: params.businessBody,
        beneficiary: evaluated.bodyBeneficiary,
        account: evaluated.bodyAccount,
        signature_valid: enforcement.signatureValid,
        algorithm_used: enforcement.algorithmUsed,
        signature_type: enforcement.signatureType,
        verification_time_ms: enforcement.verificationTimeMs,
        nonce_status: enforcement.nonceStatus,
        replay_detected: enforcement.replayDetected,
        timestamp_delta_ms: enforcement.timestampDeltaMs,
        policy_mode: evaluated.policyMode,
        integrity_headers_present: enforcement.integrityHeadersPresent,
        policy_result: {
          matched_rules: enforcement.policyResult.matchedRules,
          signature_required: enforcement.policyResult.signatureRequired,
          allowed: enforcement.policyResult.allowed,
          reason: enforcement.policyResult.reason
        },
        enforcement_mode: enforcement.enforcementMode,
        decision: "block",
        would_block: false,
        pqc_required: Boolean(serviceConfig?.pqc_required),
        pqc_verified: enforcement.pqcVerified,
        integrity_passed: enforcement.integrityPassed,
        authorization_passed: enforcement.authorizationPassed,
        authorization_reason: "upstream_execution_failed",
        identity_binding_passed: enforcement.identityBindingPassed,
        session_binding_passed: enforcement.sessionBindingPassed,
        device_binding_passed: enforcement.deviceBindingPassed,
        step_up_passed: enforcement.stepUpPassed,
        attempted_algorithm: enforcement.attemptedAlgorithm,
        required_algorithm_policy: enforcement.requiredAlgorithms,
        downgrade_attempt: enforcement.downgradeAttempt,
        pqc_policy_evasion_attempt: enforcement.pqcPolicyEvasionAttempt,
        user_id: evaluated.authorizationContext.user_id,
        session_id: evaluated.authorizationContext.session_id,
        device_id: evaluated.authorizationContext.device_id,
        channel: evaluated.authorizationContext.channel,
        lifecycle_state: "FAILED",
        lifecycle_history: appendLifecycle(lifecycleBase, "FAILED", new Date().toISOString(), "upstream_unavailable"),
        rejection_reason: "upstream_unavailable",
        reason: "upstream_unavailable",
        metadata: {
          nonce: evaluated.rawHeaders.nonce ? String(evaluated.rawHeaders.nonce) : undefined,
          timestamp: evaluated.rawHeaders.timestamp ? Number(evaluated.rawHeaders.timestamp) : undefined,
          algorithm: evaluated.rawHeaders.algorithm ? String(evaluated.rawHeaders.algorithm) : undefined,
          key_metadata: enforcement.keyMetadata,
          hybrid_components: enforcement.hybridComponentResults,
          pqc_verified: enforcement.pqcVerified,
          monitor_only: enforcement.monitorOnly,
          canonical_hash: evaluated.canonicalHash,
          ...buildBindingMetadata({
            authorizationContext: evaluated.authorizationContext,
            bindingValidation: evaluated.bindingValidation,
            stepUpReason: evaluated.stepUpValidation.reason,
            bodyAmount: evaluated.bodyAmount,
            serviceConfig
          }),
          correlation_events: ["upstream_unavailable"]
        }
      });
      return params.reply.status(502).send({
        error: "upstream_unavailable",
        reason: "Failed to reach payment-service",
        decision: "blocked",
        transaction_id: evaluated.transactionId,
        timestamp: new Date().toISOString(),
        metadata: {
          route: params.routePath,
          profile: params.profile
        }
      });
    }
  }

  async function appendAudit(input: Omit<AuditRecord, "id" | "received_at">) {
    await auditLogService.append({
      id: randomUUID(),
      received_at: input.created_at,
      ...input
    });
  }

  function buildBindingMetadata(input: {
    authorizationContext: AuthorizationContext;
    bindingValidation: BindingValidationResult;
    stepUpReason: string;
    bodyAmount: number;
    serviceConfig: ReturnType<ServiceRegistryService["resolve"]>;
  }) {
    const stepUpRequired = isStepUpRequired(input.serviceConfig, input.bodyAmount);
    const stepUpPresent = Boolean(input.authorizationContext.step_up_token);
    const stepUpValid = input.stepUpReason === "step_up_valid";
    return {
      step_up_token_present: stepUpPresent,
      step_up_validation_reason: input.stepUpReason,
      step_up_required: stepUpRequired,
      step_up_present: stepUpPresent,
      step_up_valid: stepUpValid,
      step_up_binding_result: input.stepUpReason,
      identity_validation_reason: input.bindingValidation.identity.reason,
      identity_resolved: Boolean(input.bindingValidation.identity.identity),
      identity_user_key_id: input.bindingValidation.identity.identity?.user_key_id,
      identity_validation_result: input.bindingValidation.identity.passed,
      session_validation_reason: input.bindingValidation.session.reason,
      session_valid: input.bindingValidation.session.passed,
      session_binding_result: input.bindingValidation.session.reason,
      device_validation_reason: input.bindingValidation.device.reason,
      device_valid: input.bindingValidation.device.passed,
      device_binding_result: input.bindingValidation.device.reason,
      missing_identity_context: !optionalString(input.authorizationContext.user_id),
      invalid_step_up_binding: stepUpRequired && !stepUpValid,
      invalid_session_binding: !input.bindingValidation.session.passed,
      invalid_device_binding: !input.bindingValidation.device.passed,
      tpm_key_id: input.bindingValidation.device.device?.tpm_key_id,
      tpm_attestation: input.bindingValidation.device.device?.tpm_attestation
    };
  }

  function buildLifecycleHistory(
    atIso: string,
    input: {
      integrityHeadersPresent: boolean;
      integrityPassed: boolean;
      authorizationPassed: boolean;
      blocked: boolean;
    }
  ): LifecycleTransition[] {
    const transitions: LifecycleTransition[] = [{ state: "INITIATED", at: atIso }];
    if (input.integrityHeadersPresent) {
      transitions.push({ state: "SIGNED", at: atIso });
    }
    if (input.integrityPassed) {
      transitions.push({ state: "VERIFIED", at: atIso });
    }
    if (input.authorizationPassed) {
      transitions.push({ state: "AUTHORIZED", at: atIso });
    }
    if (input.blocked) {
      transitions.push({ state: "BLOCKED", at: atIso });
    }
    return transitions;
  }

  function logSensitiveAction(requestId: string | number, action: string, metadata?: Record<string, unknown>) {
    app.log.info(
      {
        event: "sensitive_action",
        action,
        request_id: String(requestId),
        metadata
      },
      "sensitive action"
    );
  }
}

function appendLifecycle(history: LifecycleTransition[], state: LifecycleState, at: string, detail?: string): LifecycleTransition[] {
  if (history.some((item) => item.state === state)) {
    return history;
  }
  return [...history, { state, at, detail }];
}

function deriveUpstreamLifecycleState(routePath: string, responseBody: unknown): LifecycleState {
  if (routePath === "/api/upi/create") {
    const status = optionalString((responseBody as Record<string, unknown> | undefined)?.status)?.toUpperCase();
    if (status === "SUCCESS" || status === "EXECUTED") {
      return "EXECUTED";
    }
    if (status === "FAILED") {
      return "FAILED";
    }
    return "AUTHORIZED";
  }
  return "EXECUTED";
}

function classifyEventType(reason?: string): AuditEventType {
  if (!reason) {
    return "verification_failure";
  }
  if (reason.startsWith("required_algorithm_unavailable")) {
    return "required_algorithm_unavailable";
  }
  switch (reason) {
    case "replay_detected":
      return "replay_attack";
    case "missing_integrity_headers":
      return "missing_headers";
    case "required_algorithm_unavailable":
      return "required_algorithm_unavailable";
    case "pqc_required":
      return "pqc_required_violation";
    case "missing_user_context":
    case "missing_session_context":
    case "missing_device_context":
      return "missing_user_context";
    case "high_value_step_up_required":
      return "high_value_step_up_required";
    case "identity_context_missing":
    case "identity_not_found":
    case "identity_inactive":
    case "identity_binding_failed":
    case "channel_not_allowed":
      return "identity_binding_failed";
    case "device_not_registered":
    case "device_inactive":
    case "device_user_mismatch":
    case "tpm_key_missing":
    case "tpm_key_mismatch":
    case "tpm_attestation_missing":
      return "device_not_registered";
    case "invalid_session_binding":
    case "session_not_found":
    case "session_expired":
    case "session_inactive":
    case "session_user_mismatch":
    case "session_device_mismatch":
    case "session_channel_mismatch":
      return "invalid_session_binding";
    case "step_up_missing":
    case "step_up_invalid_format":
    case "step_up_proof_invalid":
    case "step_up_not_found":
    case "step_up_expired":
    case "step_up_inactive":
    case "step_up_user_mismatch":
    case "step_up_binding_mismatch":
    case "step_up_profile_mismatch":
    case "step_up_service_mismatch":
      return "step_up_failed";
    case "algorithm_not_allowed_by_service":
      return "downgrade_attempt";
    case "authorization_failed":
      return "authorization_failed";
    case "signature_required":
    case "signature_required_by_policy":
    case "policy_block":
      return "policy_violation";
    default:
      return "verification_failure";
  }
}

function readHeader(headers: Record<string, unknown>, key: string): { present: boolean; value?: string } {
  const value = headers[key];
  if (value === undefined || value === null) {
    return { present: false };
  }
  if (Array.isArray(value)) {
    return { present: true, value: value[0]?.toString().trim() };
  }
  if (typeof value === "string") {
    return { present: true, value: value.trim() };
  }
  return { present: true, value: String(value).trim() };
}

function readClientContextString(body: Record<string, unknown>, key: string): string | undefined {
  const clientContext = body.client_context;
  if (!clientContext || typeof clientContext !== "object") {
    return undefined;
  }
  return optionalString((clientContext as Record<string, unknown>)[key]);
}

function optionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isStepUpRequired(service: ReturnType<ServiceRegistryService["resolve"]>, amount: number): boolean {
  const threshold = service?.authorization_requirements?.require_step_up_for_amount_over;
  return typeof threshold === "number" && amount > threshold;
}

function parseCommaSeparatedList(value: string): Set<string> {
  const items = value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return new Set(items);
}

function normalizeRoutePath(pathOrUrl: string): string {
  const withoutQuery = pathOrUrl.split("?")[0] ?? pathOrUrl;
  return withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
}

function sendRateLimit(
  reply: {
    header(key: string, value: string): unknown;
    status(code: number): { send(payload: unknown): unknown };
  },
  requestId: string | number,
  retryAfterSeconds: number,
  reason: string
) {
  reply.header("retry-after", String(retryAfterSeconds));
  return reply.status(429).send({
    error: "rate_limited",
    reason,
    decision: "blocked",
    retry_after_seconds: retryAfterSeconds,
    request_id: String(requestId),
    timestamp: new Date().toISOString()
  });
}

function resolveIdentityKey(headers: Record<string, unknown>, body: unknown): string | undefined {
  const bodyRecord = body && typeof body === "object" ? (body as Record<string, unknown>) : undefined;
  return (
    optionalString(headers["x-api-key"]) ??
    optionalString(headers["x-qz-admin-key"]) ??
    optionalString(headers["x-user-id"]) ??
    optionalString(bodyRecord?.user_id) ??
    optionalString(bodyRecord?.customer_id)
  );
}

function requireAdminApiKey(headers: Record<string, unknown>, expected: string): boolean {
  const adminKey = readHeader(headers, "x-qz-admin-key").value;
  return Boolean(adminKey && adminKey === expected);
}

function hasValidAdminOrInternalToken(headers: Record<string, unknown>, env: AppEnv): boolean {
  const adminKey = readHeader(headers, "x-qz-admin-key").value;
  const internalToken = readHeader(headers, "x-qz-internal-token").value;
  return Boolean((adminKey && adminKey === env.QZ_ADMIN_API_KEY) || (internalToken && internalToken === env.QZ_INTERNAL_ENFORCEMENT_TOKEN));
}

function isControlPlanePath(path: string): boolean {
  const protectedPrefixes = [
    "/api/audit",
    "/api/policies",
    "/api/services",
    "/api/keys",
    "/api/identities",
    "/api/devices",
    "/api/sessions",
    "/api/stepup",
    "/api/crypto/capabilities",
    "/api/receipts",
    "/api/session/init",
    "/internal"
  ];
  return protectedPrefixes.some((prefix) => path.startsWith(prefix));
}
