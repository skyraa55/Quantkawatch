# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Project Overview

**Fake Bank** is a full-stack Indian retail net banking simulator — a portfolio project that looks and behaves like a real bank portal (HDFC/ICICI/Axis style) but uses zero real money, zero real APIs, and zero real OTPs.

Five modules: Secure Onboarding, OTP Verification, Dashboard, Fund Transfer (Pay), Credit Card Settlement.

---

## Development Commands

### Run everything (monorepo root)
```bash
npm run dev          # starts frontend (port 5173) + backend (port 3001) concurrently
npm run install:all  # install all dependencies across root, frontend, backend
```

### Frontend only
```bash
cd frontend && npm run dev
```

### Backend only
```bash
cd backend && npm run dev
```

### Verify startup
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3001/api/health` → `{ ok: true }`

---

## Tech Stack

### Frontend (`/frontend`)
- React 18 + Vite
- React Router v6
- React Query v5 (server state)
- Zustand with `persist` middleware (auth state — stored as `fakebank-auth` in localStorage)
- Tailwind CSS v3 (custom color palette — see `tailwind.config.js`)
- shadcn/ui: Dialog, Toast, Input, Button, Badge
- Axios with request/response interceptors

### Backend (`/backend`)
- Express 4
- `better-sqlite3` — **synchronous API only**, no async/callback DB calls
- `jsonwebtoken` + `bcryptjs`
- Zod (validation)
- `cors`, `helmet`, `morgan`, `dotenv`

---

## Architecture

### Monorepo layout
```
fake-bank/
├── package.json          ← root, concurrently dev script
├── frontend/src/
│   ├── pages/            ← LoginPage, RegisterPage, OtpPage, DashboardPage, PayPage, CreditCardPage
│   ├── components/
│   │   ├── shared/       ← Button, InputField, Badge, LoadingSpinner, ConfirmationDialog
│   │   ├── dashboard/    ← BalanceCard, QuickActions, TransactionTable
│   │   ├── pay/          ← BeneficiaryDropdown, SuccessScreen
│   │   └── creditcard/   ← CardDisplay, PaidState
│   ├── layouts/
│   │   ├── AuthLayout.jsx   ← no nav, centered card
│   │   └── AppLayout.jsx    ← TopNav + footer
│   ├── store/authStore.js   ← Zustand: token, user, login(), logout(), updateBalance()
│   ├── lib/
│   │   ├── axios.js         ← Axios instance + JWT interceptor + 401 redirect
│   │   └── format.js        ← formatINR(), formatDate()
│   └── router/ProtectedRoute.jsx
└── backend/src/
    ├── routes/           ← auth.js, user.js, transactions.js, creditCard.js, beneficiaries.js
    ├── middleware/        ← auth.js (JWT verify), errorHandler.js
    ├── db/               ← database.js (init + migrations), schema.sql
    ├── validators/        ← auth.schemas.js, transaction.schemas.js (Zod)
    ├── utils/            ← otp.js, customerId.js, txnReference.js
    └── data/beneficiaries.js  ← 5 hardcoded beneficiaries (never fetched from DB)
```

### Auth flow
Register → POST `/api/auth/register` (status: `PENDING_OTP`) → POST `/api/auth/login` → POST `/api/auth/verify-otp` → JWT returned → Zustand stores token + user → Axios injects on all subsequent requests → 401 response clears Zustand + redirects to `/login?reason=session_expired`

### Database
SQLite (`bank.db`) with 4 tables: `users`, `accounts`, `transactions`, `otp_sessions`. DB is initialized from `schema.sql` on server startup. All money stored as `REAL`; always use `.toFixed(2)` on both sides.

---

## Critical Rules

- **`better-sqlite3` is synchronous** — never use `async`/`await` or `.then()` on DB calls
- **All money amounts use `.toFixed(2)`** on both client and server — no exceptions
- **JWT secret lives in `.env` only** — never hardcode it
- **Fund transfers and credit card payments MUST use `db.transaction()`** (atomic SQLite transaction) to prevent balance inconsistencies
- **Beneficiaries are hardcoded** in `backend/src/data/beneficiaries.js` — not stored in DB
- **Account numbers are masked** when sent to frontend: show only last 4 digits as `XXXXXX7890`

---

## Key Business Logic

### ID / Reference Formats
- Customer ID: `FB-YYYY-XXXX` (4-digit zero-padded random, check uniqueness, retry on collision)
- Transaction reference: `TXN` + `Date.now()` + 4 random uppercase alphanumeric chars

### OTP
- 6-digit numeric, 60-second expiry, max 3 attempts, max resends tracked
- **Show OTP in a dismissible yellow dev banner** on the OTP screen (for portfolio reviewers)

### Credit Card Math
```js
newOutstanding = parseFloat((currentOutstanding - paymentAmount).toFixed(2));
newMinDue = Math.max(100, parseFloat((newOutstanding * 0.05).toFixed(2)));
```

### INR Formatting
```js
export const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
```

---

## Environment Variables

### Backend (`backend/.env`)
```
PORT=3001
JWT_SECRET=<generate: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

### Frontend (`frontend/.env`)
```
VITE_API_BASE_URL=http://localhost:3001/api
```

---

## API Base URL
- Dev: `http://localhost:3001/api`
- All protected routes require: `Authorization: Bearer <jwt_token>`

## Standard API Response Shapes
```json
// Success
{ "success": true, "data": { ... } }

// Error
{ "success": false, "message": "Human-readable summary", "errors": { "field": "specific error" } }
```

---

## UI Standards

- **Color palette** defined in `tailwind.config.js` under `extend.colors`: `navy`, `vivid-blue`, `bank-success`, `bank-danger`, `bank-warning`, `bank-bg`, `bank-card`, `bank-text`, `bank-muted`, `bank-border`
- **Font:** Inter → Roboto → system-ui
- **Cards:** `bg-white rounded-card shadow-card p-6`
- **Inputs:** height 48px (`h-12`), label always above (never placeholder-only), `border-bank-danger` on error
- **Primary button:** `bg-navy text-white rounded-lg`; disable immediately on click to prevent double-submit
- **Max content width:** 960px centered, 24px padding
- **Responsive:** desktop + mobile only (skip tablet)

## Deployment
- Frontend → Vercel
- Backend → Railway (persistent SQLite volume)
