# Frontend vs Backend Contract Diff

Generated on: 2026-04-13

Assessed frontend contract source: `apps/frontend_new/frontend/src/api/adapters/frontendCompat.ts`.

Assessed backend contract sources:
- `apps/quantzen-middleware/src/core/build-app.ts`
- `apps/payment-service/src/index.ts`
- `apps/server/src/api/routes.ts`

## Classification (Before Compatibility Layer)

| Frontend Endpoint | Closest Existing Backend Endpoint | Status | Gap |
|---|---|---|---|
| `POST /api/v1/auth/login` | None | MISSING IN BACKEND | No auth login endpoint in middleware/payment/server for frontend banking login shape. |
| `POST /api/v1/auth/register` | None | MISSING IN BACKEND | No registration endpoint for frontend bank user profile. |
| `GET /api/v1/bootstrap` | Partial: `GET /api/identities`, `GET /api/devices` | MISMATCH | Backend exposes identity/device registries, not a unified frontend session/account payload. |
| `GET /api/v1/transactions` | `GET /api/transactions/:id` | MISMATCH | Existing route is per-transaction audit record, not customer transaction list used by UI. |
| `GET /api/upi/status/:transactionId` | `GET /api/upi/status/:transactionId` | MATCH | Existing backend UPI status route already matches polling requirement. |
| `POST /api/v1/beneficiaries` | None | MISSING IN BACKEND | No beneficiary CRUD in existing backend API. |
| `POST /api/v1/payments/transfer` | `POST /api/upi/pay`, `POST /api/netbanking/transfer`, `POST /api/payment` | MISMATCH | Payload and response envelope differ; existing endpoints are protected transaction APIs. |
| `POST /api/v1/bills/pay` | `POST /api/payment` | MISMATCH | Billing payload/receipt shape differs from existing generic payment schema. |
| `POST /api/v1/cards/pay` | `POST /api/card/credit/pay` | MISMATCH | Existing card endpoint requires secure transaction schema; frontend expects simplified card bill pay shape. |
| `POST /api/v1/cards/debit/pay` | `POST /api/card/debit/pay` | MISMATCH | Existing debit endpoint requires secure transaction schema; frontend expects simplified debit pay shape. |
| `PATCH /api/v1/cards/settings` | None | MISSING IN BACKEND | No frontend card freeze/limit settings route. |
| `PATCH /api/v1/profile` | None | MISSING IN BACKEND | No frontend profile update route. |
| `PATCH /api/v1/security` | None | MISSING IN BACKEND | No frontend security preference update route. |

## Resolution Applied

All missing/mismatched frontend endpoints were resolved via **non-invasive compatibility routes** in middleware:
- Added new namespace: `/api/v1/*`
- Existing backend routes were not modified.
- Where possible, wrappers make best-effort calls to existing payment routes (`/api/payment`, `/api/upi/pay`, `/api/netbanking/transfer`, `/api/card/credit/pay`, `/api/card/debit/pay`).
- Wrapper responses use a normalized envelope:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "code": "...",
  "request_id": "..."
}
```

## Classification (After Compatibility Layer)

| Frontend Endpoint | Backing Endpoint | Status |
|---|---|---|
| `POST /api/v1/auth/login` | `POST /api/v1/auth/login` | MATCH |
| `POST /api/v1/auth/register` | `POST /api/v1/auth/register` | MATCH |
| `GET /api/v1/bootstrap` | `GET /api/v1/bootstrap` | MATCH |
| `GET /api/v1/transactions` | `GET /api/v1/transactions` | MATCH |
| `GET /api/upi/status/:transactionId` | `GET /api/upi/status/:transactionId` | MATCH |
| `POST /api/v1/beneficiaries` | `POST /api/v1/beneficiaries` | MATCH |
| `POST /api/v1/payments/transfer` | `POST /api/v1/payments/transfer` | MATCH |
| `POST /api/v1/bills/pay` | `POST /api/v1/bills/pay` | MATCH |
| `POST /api/v1/cards/pay` | `POST /api/v1/cards/pay` | MATCH |
| `POST /api/v1/cards/debit/pay` | `POST /api/v1/cards/debit/pay` | MATCH |
| `PATCH /api/v1/cards/settings` | `PATCH /api/v1/cards/settings` | MATCH |
| `PATCH /api/v1/profile` | `PATCH /api/v1/profile` | MATCH |
| `PATCH /api/v1/security` | `PATCH /api/v1/security` | MATCH |

## Unresolved Mismatches

None at contract-mapping level.
