# Required Environment Variables

Populate these in `/opt/quantzen/.env.production` (or equivalent) using values from SSM Parameter Store / Secrets Manager.

## Required Secrets

- `QZ_LOCAL_SIGNING_SECRET`
- `QZ_ADMIN_API_KEY`
- `QZ_INTERNAL_ENFORCEMENT_TOKEN`
- `QZ_RSA_PRIVATE_KEY_PEM`
- `QZ_RSA_PUBLIC_KEY_PEM`
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (if `UPI_PROVIDER_MODE=razorpay`)

## Required Runtime

- `MIDDLEWARE_IMAGE`
- `PAYMENT_SERVICE_IMAGE`
- `REDIS_URL` (shared Redis/ElastiCache endpoint)
- `QZ_CORS_ALLOWED_ORIGINS`
- `QZ_CONFIG_DIR`
- `QZ_ENVIRONMENT=prod`
- `DEMO_MODE=false`
- `QZ_CONTROL_PLANE_PROTECTION=true`

## Optional Mock-Mode UX

- `PAYMENT_PUBLIC_BASE_URL` (base URL used in mock UPI payment links; local default is `http://localhost:4010`)

## High-Value Safety Controls

- `QZ_RATE_LIMIT_IP_RPS`
- `QZ_RATE_LIMIT_IDENTITY_RPS`
- `QZ_RATE_LIMIT_EXPENSIVE_RPS`
- `QZ_MAX_BODY_BYTES`
- `QZ_REQUEST_TIMEOUT_MS`
- `QZ_UPSTREAM_TIMEOUT_MS`
- `QZ_UPSTREAM_CB_FAILURE_THRESHOLD`
- `QZ_UPSTREAM_CB_RESET_MS`
- `PAYMENT_PROVIDER_TIMEOUT_MS`
- `PAYMENT_PROVIDER_CB_FAILURE_THRESHOLD`
- `PAYMENT_PROVIDER_CB_RESET_MS`

Start from `.env.production.example` and override only what you need.
