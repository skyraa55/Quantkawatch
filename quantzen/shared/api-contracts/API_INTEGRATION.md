# API Integration - Frontend Compatibility Layer

Generated on: 2026-04-13

## Scope

This integration connects the new frontend (`apps/frontend_new/frontend`) to existing backend services using a non-invasive compatibility layer:
- Existing backend routes remain unchanged.
- Existing frontend UX/flow remains unchanged.
- New middleware wrapper routes were added under `/api/v1/*`.
- Frontend calls are centralized through `src/api/client.ts` and adapter functions.

## Environment

Frontend API base URL is now environment-driven:
- Variable: `VITE_API_BASE_URL`
- Used in: `apps/frontend_new/frontend/src/api/client.ts`

Example:

```bash
VITE_API_BASE_URL=http://localhost:4001
```

## Mapping Table

| Frontend Contract Endpoint | Middleware Compatibility Endpoint | Existing Backend Route Reused |
|---|---|---|
| `POST /api/v1/auth/login` | `POST /api/v1/auth/login` | N/A (compat implementation) |
| `POST /api/v1/auth/register` | `POST /api/v1/auth/register` | N/A (compat implementation) |
| `GET /api/v1/bootstrap` | `GET /api/v1/bootstrap` | N/A (compat aggregation) |
| `GET /api/v1/transactions` | `GET /api/v1/transactions` | N/A (compat aggregation) |
| `GET /api/v1/monitor/transactions` | `GET /api/v1/monitor/transactions` | Wrapper to `/api/audit/logs` |
| `GET /api/v1/monitor/report` | `GET /api/v1/monitor/report` | Wrapper to `/api/audit/report` |
| `GET /api/v1/transactions/:id` | `GET /api/v1/transactions/:id` | Wrapper to `/api/transactions/:id` |
| `GET /api/v1/receipts/:transactionId` | `GET /api/v1/receipts/:transactionId` | Wrapper to `/api/receipts/:transactionId` |
| `POST /api/v1/beneficiaries` | `POST /api/v1/beneficiaries` | N/A (compat implementation) |
| `POST /api/v1/payments/transfer` | `POST /api/v1/payments/transfer` | Strict bridge to `/api/upi/create` (UPI), `/api/netbanking/transfer`, or `/api/payment` (middleware block/failure is propagated) |
| `GET /api/upi/status/:transactionId` | `GET /api/upi/status/:transactionId` | Existing backend route reused by adapter for UPI provider lifecycle polling |
| `POST /api/v1/bills/pay` | `POST /api/v1/bills/pay` | Strict bridge to `/api/payment` (middleware block/failure is propagated) |
| `POST /api/v1/cards/pay` | `POST /api/v1/cards/pay` | Strict bridge to `/api/card/credit/pay` (middleware block/failure is propagated) |
| `POST /api/v1/cards/debit/pay` | `POST /api/v1/cards/debit/pay` | Strict bridge to `/api/card/debit/pay` (middleware block/failure is propagated) |
| `PATCH /api/v1/cards/settings` | `PATCH /api/v1/cards/settings` | N/A (compat implementation) |
| `PATCH /api/v1/profile` | `PATCH /api/v1/profile` | N/A (compat implementation) |
| `PATCH /api/v1/security` | `PATCH /api/v1/security` | N/A (compat implementation) |

## Adapter Transformations

Frontend adapters live in:
- `apps/frontend_new/frontend/src/api/adapters/frontendCompat.ts`

Shared API client:
- `apps/frontend_new/frontend/src/api/client.ts`

### Request transformations

- `transferAdapter` maps frontend transfer payload (`recipient`, `amount`, `method`, `remarks`) to compatibility request body and includes UPI-specific fields (`upiId`, `payeeName`) when method is UPI.
- `upiStatusAdapter` reuses existing backend `GET /api/upi/status/:transactionId` for Razorpay/UPI lifecycle polling.
- `payBillAdapter` maps bill payment payload (`billerName`, `category`, `dueDate`) to compatibility request body.
- `payCreditCardAdapter` maps card amount to compatibility request body.
- `payDebitCardAdapter` maps debit card amount/note to compatibility request body.
- `cardSettingsAdapter` maps either `dailyLimit` or `frozen` updates to one route.

### Response transformations

- All adapter calls normalize to frontend action results:
  - Success: `{ ok: true, data }`
  - Failure: `{ ok: false, message }`
- Compatibility wrapper routes now surface middleware enforcement/upstream failures as `success: false` envelopes instead of silently returning success, so control-plane policy decisions are reflected in customer UI outcomes.
- Compatibility wrapper routes now bootstrap binding context (`/api/session/init`), perform step-up token issuance when needed (`/api/stepup/prepare` + `/api/stepup/issue`), and sign protected payloads (`/api/sdk/sign`) before forwarding to protected middleware routes.
- Store-level actions convert compatibility payloads into existing UI state shapes:
  - Transfer receipt format
  - Bill payment receipt format
  - Card payment receipt format
  - Profile/security/card state updates

## Local Runtime Note

`/api/session/init` updates registry state and needs write access to files under `config/` (for example `config/devices.json`).
If local ownership/permissions are restrictive, compatibility payments can fail with `EACCES`.

## Wrapper Routes Created

Added in middleware file:
- `apps/quantzen-middleware/src/core/frontend-compat-routes.ts`

Registered from:
- `apps/quantzen-middleware/src/core/build-app.ts`

Created routes:
- `GET /api/v1/healthz`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/register`
- `GET /api/v1/bootstrap`
- `GET /api/v1/transactions`
- `GET /api/v1/monitor/transactions`
- `GET /api/v1/monitor/report`
- `GET /api/v1/transactions/:id`
- `GET /api/v1/receipts/:transactionId`
- `POST /api/v1/beneficiaries`
- `POST /api/v1/payments/transfer`
- `POST /api/v1/bills/pay`
- `POST /api/v1/cards/pay`
- `POST /api/v1/cards/debit/pay`
- `PATCH /api/v1/cards/settings`
- `PATCH /api/v1/profile`
- `PATCH /api/v1/security`

All wrapper responses follow:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "code": "OK",
  "request_id": "..."
}
```

## Health Check

Existing backend health endpoint already present and unchanged:
- `GET /healthz` on middleware

Also exposed for frontend compatibility namespace:
- `GET /api/v1/healthz`

## Files Updated for Integration

Frontend:
- `apps/frontend_new/frontend/src/api/client.ts` (new)
- `apps/frontend_new/frontend/src/api/adapters/frontendCompat.ts` (new)
- `apps/frontend_new/frontend/src/store/bankStore.js` (modified)
- `apps/frontend_new/frontend/src/pages/LoginPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/RegisterPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/PayPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/CreditCardPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/DebitCardPage.jsx` (new)
- `apps/frontend_new/frontend/src/pages/TransactionsPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/SettingsPage.jsx` (modified)
- `apps/frontend_new/frontend/src/pages/DashboardPage.jsx` (modified)
- `apps/frontend_new/frontend/src/App.jsx` (modified)

Backend:
- `apps/quantzen-middleware/src/core/frontend-compat-routes.ts` (new)
- `apps/quantzen-middleware/src/core/build-app.ts` (modified)

Contracts/Docs:
- `shared/api-contracts/frontend-contract.json` (new)
- `shared/api-contracts/backend-contract.json` (new)
- `shared/api-contracts/contract-diff.md` (new)
- `shared/api-contracts/API_INTEGRATION.md` (new)
