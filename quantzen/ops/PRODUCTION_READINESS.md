# QuantZen Production Readiness

This document summarizes production hardening completed for AWS deployment of middleware and banking demo workloads, without changing business logic or API contracts.

## 1) What Was Fixed

### Secrets and key management

- Removed file-based RSA private key usage from runtime paths.
- Runtime signing now reads:
  - `QZ_RSA_PRIVATE_KEY_PEM`
  - `QZ_RSA_PUBLIC_KEY_PEM`
- Added strict startup validation for required secrets and placeholder values.
- Sanitized root `.env` and templates to remove live secrets.
- Added ignore rules for secret-bearing files (`.env.*`, `*.pem`, key/cert stores, `config/keys`, `secrets`).
- Deleted committed private key file: `config/keys/rsa-private.pem`.

### Demo route isolation

- Demo-compatible routes are now registered only when `DEMO_MODE=true`.
- Production guardrail: startup fails if `NODE_ENV=production` and `DEMO_MODE=true`.
- `DEMO_MODE` defaults to `false` in production templates.

### State and HA correctness

- Redis-backed state implemented for:
  - audit logs
  - session context
  - step-up tokens
  - UPI transaction state (payment-service)
  - authorization receipts
- In-memory per-instance state removed from production transaction-critical paths.
- TTL controls added for sessions, tokens, audit/receipt records, rate-limit buckets, UPI state.

### Rate limiting

- Middleware and payment-service token buckets now use Redis Lua scripts.
- Limits and TTL are environment-configurable with safe defaults.
- Buckets are shared globally across instances.

### Autoscaling

- Terraform ASG now includes target-tracking policies for:
  - `ASGAverageCPUUtilization`
  - optional `ALBRequestCountPerTarget`
- Validation enforces:
  - `min_size >= 2`
  - `desired_capacity >= 2`
  - `max_size >= min_size`
- ALB health checks are integrated with ASG (`health_check_type = ELB`).

### Network and IAM hardening

- App instances run in private subnets behind ALB.
- Launch template explicitly sets `associate_public_ip_address = false`.
- IAM policy removed wildcard KMS decrypt and now scopes to `kms_key_arns` with `kms:ViaService` condition for SSM/Secrets Manager.

### Deployment immutability

- Removed `git pull` / repository mutation from EC2 bootstrap.
- Bootstrap expects AMI-baked deployment manifests (`/opt/quantzen/app/docker-compose.prod.yml`).
- Production compose now requires explicit image tags:
  - `MIDDLEWARE_IMAGE`
  - `PAYMENT_SERVICE_IMAGE`
- No `:latest` fallback.

### WAF hardening

- Terraform WAF includes:
  - AWS Managed CommonRuleSet
  - AWS Managed KnownBadInputs
  - AWS Managed SQLi
  - AWS Managed Amazon IP Reputation
  - rate-based IP block rule
- `ops/aws/WAF.md` aligned with implemented baseline.

### Node/build alignment

- Node runtime/build baseline updated to `>=20.19.0`.
- Dockerfiles updated to Node `20.19-alpine`.
- Root and frontend package engines updated.

### Logging and observability

- Fastify JSON structured logging retained/enforced.
- Request ID generation and propagation via `x-request-id` in middleware and payment-service.
- Errors logged with context and redaction for sensitive headers/secrets.
- Logs are emitted to stdout/stderr for CloudWatch collection.

### Startup fail-safe checks

- Startup fails when:
  - required secrets missing/placeholder
  - Redis unreachable
  - critical production env invalid (for example demo mode enabled in prod, missing allowed CORS origins)

## 2) Required AWS Setup

1. VPC with public ALB subnets and private app subnets (Terraform starter provided).
2. External Redis (ElastiCache Redis/Valkey recommended) and set `REDIS_URL`.
3. ECR repositories for middleware and payment-service images.
4. SSM Parameter Store (or Secrets Manager) entries for production env and secret values.
5. ACM certificate for ALB HTTPS listener.
6. WAFv2 regional Web ACL attached to ALB.
7. IAM instance profile with scoped SSM/Secrets Manager and scoped KMS decrypt (`kms_key_arns`).
8. CloudWatch alarms/dashboards for ALB, ASG, and app logs.

## 3) Required Environment Variables (Production)

At minimum:

- `MIDDLEWARE_IMAGE`, `PAYMENT_SERVICE_IMAGE` (explicit immutable tags)
- `REDIS_URL`
- `QZ_LOCAL_SIGNING_SECRET`
- `QZ_ADMIN_API_KEY`
- `QZ_INTERNAL_ENFORCEMENT_TOKEN`
- `QZ_RSA_PRIVATE_KEY_PEM`
- `QZ_RSA_PUBLIC_KEY_PEM`
- `QZ_CORS_ALLOWED_ORIGINS`
- `DEMO_MODE=false`
- `QZ_CONTROL_PLANE_PROTECTION=true`
- Razorpay credentials only if `UPI_PROVIDER_MODE=razorpay`

Use `.env.production.example` as the baseline contract.

## 4) Deployment Flow

1. Build and push versioned images to ECR.
2. Bake/update AMI with deployment manifests (`docker-compose.prod.yml`, aws ops scripts).
3. Store full production env content in SSM parameter (referenced by `env_ssm_parameter`).
4. Apply Terraform (`ops/aws/terraform`) with:
   - `ami_id`
   - `certificate_arn`
   - `kms_key_arns`
   - capacity/scaling values
5. ASG launches EC2; bootstrap pulls env from SSM, logs into ECR, pulls pinned images, starts compose stack.
6. Validate:
   - ALB target health (`/healthz`)
   - service readiness (`/readyz`)
   - WAF ACL association
   - autoscaling policies attached

## 5) Rollback Steps

1. Re-point deployment env (`MIDDLEWARE_IMAGE`, `PAYMENT_SERVICE_IMAGE`) to previous known-good tags.
2. Trigger ASG instance refresh or redeploy compose on instances.
3. Verify health/readiness and ALB target healthy counts.
4. If needed, roll back Terraform changes from prior state/plan.
5. Keep Redis data TTL-driven; no schema migration rollback required for current state keys.

## 6) Remaining Limitations

- Terraform starter uses a single NAT gateway baseline (cost-optimized). This is a known AZ-failure blast radius and should be upgraded to multi-AZ NAT for higher availability.
- Existing demo compatibility data structures remain in-memory inside demo-only route module, but they are inaccessible in production when `DEMO_MODE=false`.

