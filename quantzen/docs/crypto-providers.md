# Crypto Provider Layer (Phase 3)

## Interfaces

Implemented in [`signature-service.ts`](/home/canna/Desktop/2026/zenith/quantzen/apps/quantzen-middleware/src/services/signature-service.ts):

- `KeyProvider`
- `SignatureProvider`
- `SignatureVerifier`

## Supported Algorithms

1. `hmac-sha256`
- Real implementation
- Shared secret from `QZ_LOCAL_SIGNING_SECRET`

2. `rsa`
- Real implementation with Node `crypto`
- Runtime PEM material from environment secrets:
  - `QZ_RSA_PRIVATE_KEY_PEM`
  - `QZ_RSA_PUBLIC_KEY_PEM`
- No filesystem key reads in production runtime

3. `ml-dsa`
- Library-backed path via `@noble/post-quantum/ml-dsa.js`
- Requires `QZ_ML_DSA_ENABLED=true`
- Local-demo lifecycle model in Phase 3 (deterministic seed), not production HSM lifecycle
- If unavailable/disabled, verification returns explicit `algorithm_unavailable:*` error

4. `hybrid`
- Strict multi-component verification:
  - required components are configured per service (`hybrid_required_components`)
  - all required components must be present and valid
  - no silent fallback to single-signature success
- format: `hmac=<sig>;rsa=<sig>;ml-dsa=<sig>`
- if a required component provider is unavailable: `required_algorithm_unavailable:<component>:<reason>`

## Key Metadata Captured

Every verification includes metadata for audit:
- `key_id`
- `algorithm`
- `provider`
- `version`
- `status`
- `environment`
- `created_at`
- optional `expires_at`

And timing:
- `verification_time_ms`

## Failure Semantics

Unsupported/unavailable algorithms are blocked with structured responses:

```json
{
  "error": "unsupported_algorithm",
  "reason": "...",
  "decision": "blocked",
  "transaction_id": "...",
  "timestamp": "...",
  "metadata": {}
}
```

ML-DSA disabled/unavailable returns explicit algorithm availability errors, and strict hybrid policies can return `required_algorithm_unavailable`.

## Capability Status Endpoint

`GET /api/crypto/capabilities` returns:
- `algorithm`
- `status` (`real | local-demo | unavailable`)
- `provider`
- `notes`

Current intent:
- `hmac-sha256`: `real`
- `rsa`: `real`
- `ml-dsa`: `local-demo` (or `unavailable`)
- `hybrid`: status derived from available required components
