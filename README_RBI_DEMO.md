# QuantZen RBI Demo Guide (Phase 4.6)

## 1. RBI Narrative

QuantZen demonstrates transaction-level integrity enforcement inside a bank network:
- TLS unchanged
- IAM unchanged
- Core banking unchanged
- QuantZen adds cryptographic request-intent binding, replay defense, and decision traceability

## 2. Demo Architecture

```text
Client / SDK
  -> Kong Gateway + quantzen-enforcer plugin
      -> QuantZen internal enforcement API (/internal/enforce)
      -> thin allow/block execution at gateway
  -> Backend services (Payment + Netbanking transfer mock)

Control Plane UI:
  Dashboard, Transaction Monitor (+ Detail), Security Events, Identities, Devices, Sessions, Step-Up Tokens, Services, Keys, Capabilities, Policy Editor
```

## 3. Crypto Status (Exact)

- `hmac-sha256`: real, active
- `rsa`: real local signing/verification using Node crypto and local PEM keys
- `ml-dsa`: local-demo provider path using `@noble/post-quantum` when runtime-enabled and available
- `hybrid`: strict multi-component verification, driven by service policy (`hybrid_required_components`)

Header:
- `X-QZ-Alg: hmac-sha256 | rsa | ml-dsa | hybrid`

Hybrid signature format:
- `X-QZ-Signature: hmac=<base64url>;rsa=<base64url>;ml-dsa=<base64url>`
- Components not required by policy may be omitted.
- If required component is missing or unavailable, request is blocked.

## 4. Transaction Profiles

- `payment-v1` on `POST /api/payment`
- `netbanking-transfer-v1` on `POST /api/netbanking/transfer`

Netbanking profile includes:
- `amount`, `currency`, `payer_account`, `payee_account`, `beneficiary_id`
- `channel`, `transaction_type`, `customer_id`, `session_id`
- `timestamp`, `nonce`

Profile context is included in canonicalization for netbanking transfer signatures.

## 5. Attack Simulations (Demo Script)

Run:
```bash
make demo
```

Scenarios:
1. Strict mode enablement
2. Valid payment (HMAC)
3. Valid netbanking transfer (HMAC)
4. Valid netbanking transfer (RSA)
5. Valid netbanking transfer (Hybrid)
6. Tampered transfer
7. Replay transfer
8. Unsigned strict-mode transfer
9. Wrong algorithm
10. Service misconfiguration (algorithm disallowed)

## 6. Audit and Compliance Outputs

Enhanced audit fields include:
- `audit_version`
- `event_type`
- algorithm and signature type
- key metadata (id/algorithm/provider/version)
- verification time
- replay status
- policy mode and decision reason
- enforcement mode (`disabled|monitor|enforce`)
- `would_block` for monitor mode
- `pqc_required` and `pqc_verified`
- route/profile/environment/service mapping
- user/session/device/channel binding context
- TPM device identity summary (`metadata.tpm_key_id`, `metadata.tpm_attestation`)
- integrity vs authorization outcomes
- lifecycle state history
- authorization receipt reference (`receipt_id`)

Endpoints:
- `GET /api/audit/logs`
- `GET /api/transactions/:id`
- `GET /api/audit/report`
- `GET /api/audit/export`
- `GET /api/policies/history`
- `GET /api/services/history`
- `GET /api/services/posture`
- `GET /api/keys`
- `GET /api/crypto/capabilities`
- `POST /api/session/init` (optional local-demo session bootstrap)
- `GET /api/identities`
- `GET /api/devices`
- `GET /api/sessions`
- `POST /api/stepup/issue`
- `POST /api/stepup/prepare`
- `GET /api/stepup/tokens`
- `GET /api/receipts/:transactionId`
- `POST /internal/enforce` (plugin-only, token-protected)
- `GET /internal/config/snapshot` (plugin sync, token-protected)
- `POST /internal/transactions/executed` (upstream execution callback)

Report includes:
- counts by algorithm/profile/environment
- blocked-by-reason
- replay attempts
- signature failures
- compliance indicators

## 7. Control Plane

Tabs:
- Dashboard: protected %, attacks blocked, policy mode
- Transaction Monitor: row list + detail panel
- Security Events: grouped blocked reasons
- Services: registry CRUD by environment, algorithms, policy linkage
- Policy Editor: JSON policy updates

## 8. Banking Stack Mapping

- API Gateway: existing edge layer remains
- Core banking: existing service contract remains
- IAM: unchanged
- HSM/KMS: can replace local key provider in same provider interface
- Kong plugin mode is active with middleware-owned enforcement logic and local-first hardening.

## 9. Known Constraints

- Local-first deployment only (Docker Compose)
- Audit persistence is in-memory for current MVP scope
- ML-DSA is local-demo cryptography in this phase and not a production key lifecycle model
- Full HSM/KMS-backed identity/session/device trust and legal-grade non-repudiation are deferred beyond Phase 4.6.
- Authorization receipt proof is local-demo RSA and does not claim legal-grade non-repudiation
- Session bootstrap is local-demo context binding and does not replace bank IAM authentication
- TPM fields are local-demo software-emulated device identity metadata and are not hardware-backed remote attestation
