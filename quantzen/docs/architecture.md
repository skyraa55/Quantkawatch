# QuantZen Phase 4 Architecture

## Service Topology

```text
data plane:
  kong (:8000)
    -> quantzen-enforcer plugin (access phase)
    -> payment-service (Fastify :4010)
    -> quantzen-middleware internal API (:4001/internal/enforce)

control plane:
  api-gateway (NGINX :8080)
    -> quantzen-middleware (Fastify :4001)
      -> redis (nonce replay cache)
control-plane-ui (Vite/React :5173)
```

## Middleware Internal Boundaries

- [`build-app.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/core/build-app.ts):
  - Fastify routes and wiring
  - internal plugin endpoints (`/internal/enforce`, `/internal/config/snapshot`)
- [`enforcement-engine.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/core/enforcement-engine.ts):
  - reusable policy + verification + replay decision core
  - future Kong plugin can call this module with normalized inputs
- [`signature-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/signature-service.ts):
  - algorithm routing + strict hybrid component verification
  - key metadata propagation
- [`key-registry-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/key-registry-service.ts):
  - local-first key identity registry
  - active key resolution by algorithm + environment
- [`policy-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/policy-service.ts):
  - policy evaluation + policy change history hashes
- [`service-registry-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/service-registry-service.ts):
  - route-to-service resolution by environment
  - enforcement mode + service history
- [`audit-log-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/audit-log-service.ts):
  - audit v2 append/list/report aggregation

## Enforcement Input/Output Contract

Input model:
- route
- profile
- headers (`signature`, `timestamp`, `nonce`, `algorithm`)
- canonical payload
- service config (resolved from registry)
- environment
- policy result
- authorization context (`user_id`, `session_id`, `device_id`, `channel`, optional `step_up_token`)

Output model:
- `allow` / block
- normalized error + reason
- separate integrity and authorization outcomes
- signature metadata
- replay/timestamp metadata
- key metadata for audit
- `enforcementMode` (`disabled|monitor|enforce`)
- `wouldBlock` for monitor-only operation
- hybrid component results and PQC verification indicator
- lifecycle state hint (`VERIFIED` / `AUTHORIZED` / `BLOCKED`)

This boundary is proxy-agnostic and can be reused by:
- reverse proxy mode (current)
- gateway plugin mode (Phase 4)
- sidecar mode

## Kong Plugin Boundary

Plugin module:
- [`handler.lua`](/home/canna/Desktop/2026/zenith/quantzen/kong/custom-plugins/kong/plugins/quantzen-enforcer/handler.lua)

Contract:
- plugin extracts request context and forwards to `/internal/enforce`
- middleware returns `allow|block` decision + metadata
- plugin blocks with `403` or forwards upstream
- plugin supports config snapshot cache via `/internal/config/snapshot`

The plugin intentionally does not own cryptographic checks, policy logic, replay detection, or audit persistence.

## Enforcement Modes

- `disabled`: no integrity enforcement, request allowed, audit records unprotected posture
- `monitor`: full checks executed, request allowed, `would_block=true` when violations occur
- `enforce`: full checks executed, violating requests blocked

## Phase 4.5 Additions

- Authorization layer added after integrity verification:
  - requires configurable user/session/device context
  - supports high-value step-up token requirement (`stepup:<token>`)
- Lifecycle model tracked in audit records:
  - `INITIATED -> SIGNED -> VERIFIED -> AUTHORIZED -> EXECUTED`
  - `BLOCKED` and `FAILED` terminal states
- Authorization receipt service:
  - receipt generated and retrievable by `transaction_id`
  - local-demo RSA proof included when available
  - explicitly not an HSM-backed legal non-repudiation claim
- Optional session bootstrap endpoint:
  - `POST /api/session/init`
  - produces local-demo session context for user/session/device binding
- Handshake reuse status:
  - prior Kyber/AEAD extension flow in `apps/server` and `apps/extension` was reviewed
  - full encrypted-request migration was intentionally deferred to avoid destabilizing Kong gateway-native enforcement in this phase
  - current phase reuses the session bootstrap concept for binding, with full transport/session cryptography planned for later hardening phases

## Phase 4.6 Hardening Additions

- Identity/session/device context is now treated as an authorization primitive, not metadata-only:
  - validation results are emitted as explicit sub-results (`identity_binding_passed`, `session_binding_passed`, `device_binding_passed`)
  - signed request canonical payloads include identity/session/device/channel context
- Step-up flow now uses a verifiable local-demo artifact:
  - `/api/stepup/prepare` returns deterministic transaction binding hash + timestamp/nonce context
  - `/api/stepup/issue` issues a signed step-up token bound to user + transaction hash + profile/service scope
  - token proof signature is verified during enforcement
  - token is consumed (single-use semantics) when used in an authorized path
- Audit schema now includes explicit downgrade and binding-evasion visibility:
  - attempted vs effective algorithm
  - `downgrade_attempt` and `pqc_policy_evasion_attempt`
  - `missing_identity_context`, `invalid_step_up_binding`, `invalid_session_binding`, `invalid_device_binding`
- Authorization receipt now carries hardened summaries for:
  - identity/session/device binding
  - step-up validation
  - authorization sub-results + downgrade flag
