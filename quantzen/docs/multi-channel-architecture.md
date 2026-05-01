# Multi-Channel Transaction Architecture

This phase extends QuantZen from single/limited transaction simulation to a multi-channel model while preserving Kong-native enforcement.

## Channels

- Netbanking: `POST /api/netbanking/transfer` (`netbanking-transfer-v1`)
- UPI: `POST /api/upi/pay` (`upi-payment-v1`)
- Credit Card: `POST /api/card/credit/pay` (`card-credit-v1`)
- Debit Card: `POST /api/card/debit/pay` (`card-debit-v1`)
- Generic Payment: `POST /api/payment` (`payment-v1`)

All channels:
- are signed via `/api/sdk/sign`
- go through Kong proxy to protected routes
- are evaluated by middleware enforcement (`/internal/enforce`)
- produce audit records and optional authorization receipts

## Service Registry Mapping

Service entries now include `channel_type` (`GENERIC|NETBANKING|UPI|CARD_CREDIT|CARD_DEBIT`) plus:
- route prefix
- required profile
- allowed algorithms
- enforcement mode
- step-up threshold (`authorization_requirements.require_step_up_for_amount_over`)

## Policy Controls Model

Policy JSON now supports backend-style controls for base policy and policy sets:
- `channel`
- `required_profile`
- `enforcement_mode`
- `allowed_algorithms`
- `require_pqc`
- `require_signed_request`
- `require_user_context`
- `require_session_context`
- `require_device_context`
- `require_step_up_for_amount_over`

Middleware resolves `service.policy_id` and applies policy controls over service defaults before enforcement.

Additional policy APIs:
- `GET /api/policies/diagnostics` (missing policy IDs, channel mismatches, policy sets missing controls)
- `POST /api/policies/rollback` (rollback to snapshot-enabled history entry)

## Frontend Navigation

Customer portal routes:
- `/` landing page
- `/netbanking`
- `/upi`
- `/credit-card`
- `/debit-card`
- `/transactions`

The frontend transaction flow per channel is:
1. session bootstrap (`/api/session/init`)
2. step-up prepare (`/api/stepup/prepare`)
3. optional step-up issue (`/api/stepup/issue`)
4. signing + protected submit (channel route)
5. detail + receipt fetch (`/api/transactions/:id`, `/api/receipts/:id`)

## Future UPI Integrations

UPI UI uses an abstraction layer (`payment_provider`) with a mock implementation.
Future providers (Razorpay/PhonePe) can be added by implementing:
- `initiateUpiPayment(input)`

No enforcement logic should move into provider adapters.
