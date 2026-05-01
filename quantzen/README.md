# QuantZen Phase 4 (Gateway-Native Enforcement with Kong)

QuantZen is a transaction-integrity control layer that sits between a gateway and backend banking APIs. It augments existing TLS/IAM/core banking flows with cryptographic payload binding, replay protection, policy enforcement, and auditability.

## What Is Implemented

- Gateway -> Middleware -> Payment Service flow (backward compatible)
- Protected routes:
  - `POST /api/payment` (`payment-v1`)
  - `POST /api/netbanking/transfer` (`netbanking-transfer-v1`)
  - `POST /api/upi/pay` (`upi-payment-v1`)
  - `POST /api/card/credit/pay` (`card-credit-v1`)
  - `POST /api/card/debit/pay` (`card-debit-v1`)
- Deterministic canonicalization (profile-aware)
- Real crypto provider layer:
  - `hmac-sha256` (real, active)
  - `rsa` (real, local key files)
  - `ml-dsa` (library-backed local-demo path using `@noble/post-quantum` when enabled)
  - `hybrid` (strict component verification, policy-configured)
- Replay protection via Redis nonce TTL
- Timestamp skew enforcement
- Route/service-aware policy enforcement
- Service registry + environment model (`local|uat|prod`)
- Service enforcement modes (`disabled|monitor|enforce`)
- Key registry (local lifecycle metadata + active-key resolution)
- Extended audit schema v2 + transaction detail API
- Authorization policy layer (integrity and authorization are evaluated separately)
- User/session/device/channel binding support in protected request context
- Device identity registry with TPM-style key metadata (`tpm_key_id`, local-demo `tpm_public_key_pem`, attestation flag)
- TPM key identity enforcement in transaction context (`client_context.tpm_key_id` + `client_context.tpm_attestation`)
- High-value step-up marker enforcement (`stepup:<token>`, local-demo policy structure)
- Transaction lifecycle tracking (`INITIATED`, `SIGNED`, `VERIFIED`, `AUTHORIZED`, `EXECUTED`, `BLOCKED`, `FAILED`)
- Authorization receipt artifact with local-demo proof signing
- Policy and service change history
- Crypto capability status endpoint
- Control Plane UI tabs:
  - Dashboard
  - Transaction Monitor (with detail panel)
  - Security Events
  - Identities
  - Devices (TPM-style identity view)
  - Sessions
  - Step-Up Tokens
  - Services
  - Keys
  - Capabilities
  - Policy Editor
- Kong plugin data plane (`quantzen-enforcer`) calling internal enforcement boundary
- Kong-ready enforcement boundary:
  - [`enforcement-engine.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/core/enforcement-engine.ts)

## Architecture

```text
Client/SDK
  -> Kong Gateway (:8000) + quantzen-enforcer plugin (access phase)
      -> /internal/enforce on QuantZen middleware
      -> block or forward
  -> Payment Service (Fastify :4010)

Customer Frontend (`apps/frontend_new/frontend`, React :5173)
  -> Kong Gateway (:8000) for `/api/v1/*` APIs

Control Plane UI (React :5175 via docker-compose)
  -> API Gateway (NGINX :8080) -> QuantZen middleware APIs
```

Plugin contract:
- `POST /internal/enforce` for per-request decisioning
- `GET /internal/config/snapshot` for route/service cache sync
- `POST /internal/transactions/executed` for upstream execution callback
- plugin never re-implements crypto/policy/replay logic

## Local Setup

1. Copy env file:
```bash
cp .env.example .env
```

2. Set required values in `.env`:
- `REDIS_URL`
- `QZ_LOCAL_SIGNING_SECRET`
- `QZ_ADMIN_API_KEY`
- `QZ_INTERNAL_ENFORCEMENT_TOKEN`

3. Start stack:
```bash
make setup
make up
make kong-setup
```

## Run and Validate

- Health:
  - `http://localhost:8080/health`
  - `http://localhost:8080/healthz`
  - `http://localhost:8000` (Kong proxy)
  - `http://localhost:8001/status` (Kong admin)
  - `http://localhost:4001/health`
  - `http://localhost:4001/healthz`
  - `http://localhost:4001/readyz`
  - `http://localhost:4010/health`
  - `http://localhost:4010/healthz`
  - `http://localhost:4010/readyz`
- Customer frontend (`frontend_new`):
  - `http://localhost:5173`
- Control plane UI:
  - `http://localhost:5175`

Supported validation commands:
```bash
make test
make test-unit
make test-integration
pnpm --filter @quantzen/control-plane-ui build
```

## Demo

Run full RBI demo scenarios:
```bash
make demo
```

Run gateway-native Kong scenarios:
```bash
make demo-kong
```

Customer-facing frontend (`frontend_new`, Kong-only API calls):
```bash
npm run dev --prefix apps/frontend_new/frontend
```

Frontend routes:
- `http://localhost:5173/`
- `http://localhost:5173/netbanking`
- `http://localhost:5173/upi`
- `http://localhost:5173/credit-card`
- `http://localhost:5173/debit-card`
- `http://localhost:5173/transactions`

`/send` supports:
- normal signed transfer submit (`Send Money`)
- replay simulation (`Simulate Replay Attack`)
- tamper simulation (`Simulate Tamper Attack`)
- session bootstrap (`Initialize Session`)

The script executes:
1. Strict mode enable
2. Valid generic payment (HMAC)
3. Valid netbanking transfer (ML-DSA when enabled)
4. Classical transfer blocked when PQC is required
5. Valid hybrid transfer (strict components)
6. Tampered transfer
7. Replay transfer
8. Unsigned strict-mode request
9. Wrong algorithm
10. Service misconfiguration (algorithm not allowed)
11. Audit stats and extended report

## API Highlights

- Audit:
  - `GET /api/audit/logs`
  - `GET /api/audit/logs/:id`
  - `GET /api/transactions/:id`
  - `GET /api/audit/report`
  - `GET /api/audit/export`
- Session:
  - `POST /api/session/init`
  - `GET /api/sessions`
- Identity and device registries:
  - `GET /api/identities`
  - `GET /api/devices`
- Step-up token APIs:
  - `POST /api/stepup/prepare`
  - `POST /api/stepup/issue`
  - `GET /api/stepup/tokens`
- Authorization receipts:
  - `GET /api/receipts/:transactionId`
- Policy:
  - `GET /api/policies`
  - `GET /api/policies/history`
  - `GET /api/policies/diagnostics`
  - `PUT /api/policies` (requires `x-qz-admin-key`)
  - `POST /api/policies/rollback` (requires `x-qz-admin-key`, body: `{ "history_id": "..." }`)
- Service registry:
  - `GET /api/services?environment=local|uat|prod`
  - `GET /api/services/history`
  - `GET /api/services/posture`
  - `POST /api/services`
  - `PUT /api/services/:serviceId`
  - `DELETE /api/services/:serviceId`
- Key registry:
  - `GET /api/keys`
  - `GET /api/keys/:keyId`
  - `PUT /api/keys/:keyId/status` (requires `x-qz-admin-key`)
- Crypto capabilities:
  - `GET /api/crypto/capabilities`
- Internal plugin endpoints:
  - `POST /internal/enforce` (requires `x-qz-internal-token`)
  - `GET /internal/config/snapshot` (requires `x-qz-internal-token`)
  - `POST /internal/transactions/executed` (requires `x-qz-internal-token`)

## Error Handling

Startup/runtime failures are explicit and actionable:
- `[ERROR] REDIS_URL not set ...`
- `[ERROR] QZ_LOCAL_SIGNING_SECRET not set ...`
- `[ERROR] QZ_ADMIN_API_KEY not set ...`
- `[ERROR] Unable to connect to Redis ...`
- structured blocked responses:
```json
{
  "error": "replay_detected",
  "reason": "Nonce has already been used",
  "decision": "blocked",
  "transaction_id": "...",
  "timestamp": "...",
  "metadata": {}
}
```

## Notes and Gaps

- `hmac-sha256` and `rsa` are real local implementations.
- `ml-dsa` is local-demo grade (library-backed, deterministic seed model), not production HSM lifecycle.
- TPM device identity is local-demo software-emulated metadata binding (not hardware remote attestation).
- Hybrid semantics are strict: if required components are configured, all must be present and valid; no silent downgrade.
- Audit storage is currently in-memory (resets on middleware restart).
- Kong plugin is local-first in this phase; production hardening for secrets/mTLS/HA remains.
- Identity/session/device binding is structural and local-demo: registry-backed authorization context is cryptographically bound in signed payloads, but this is not a full IAM stack.
- Authorization receipt proof is local-demo RSA and is not a legal non-repudiation artifact.
- Policy controls are now channel-aware (`controls`) and can override service enforcement posture, but approvals and RBAC workflows are not implemented yet.

## Extra Docs

- RBI demo guide: [README_RBI_DEMO.md](/home/canna/Desktop/2026/zenith/quantzen/README_RBI_DEMO.md)
- Architecture notes: [docs/architecture.md](/home/canna/Desktop/2026/zenith/quantzen/docs/architecture.md)
- Crypto provider notes: [docs/crypto-providers.md](/home/canna/Desktop/2026/zenith/quantzen/docs/crypto-providers.md)
- Multi-channel notes: [docs/multi-channel-architecture.md](/home/canna/Desktop/2026/zenith/quantzen/docs/multi-channel-architecture.md)
- Production deployment guide: [DEPLOYMENT.md](/home/canna/Desktop/2026/zenith/quantzen/DEPLOYMENT.md)
- AWS ops assets: [ops/aws/README.md](/home/canna/Desktop/2026/zenith/quantzen/ops/aws/README.md)
