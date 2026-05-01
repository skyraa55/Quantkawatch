# Fake Bank — Indian Net Banking Simulator

A high-fidelity full-stack Indian retail net banking simulator built as a portfolio project. It looks and behaves like a real bank portal (HDFC/ICICI/Axis style) — but uses zero real money, zero real APIs, and zero real OTPs.

---

## Features

| Module | What it does |
|---|---|
| **Secure Onboarding** | Registration with real-time password strength validation |
| **OTP Verification** | 6-digit OTP flow with 60s timer, auto-focus, paste support, dev banner |
| **Dashboard** | Live balance, recent transactions, quick-action buttons |
| **Fund Transfer** | Send money to 5 pre-set beneficiaries via IMPS / NEFT / UPI |
| **Credit Card Settlement** | Pay outstanding bill with Min Due / Total Outstanding quick-fill |

---

## Tech Stack

**Frontend** — React 18 · Vite · Tailwind CSS v3 · shadcn/ui · React Query v5 · Zustand · Axios · React Router v7

**Backend** — Node.js 20 · Express 5 · better-sqlite3 · bcryptjs · jsonwebtoken · Zod v4

**Hosting** — Vercel (frontend) · Railway (backend + SQLite)

---

## Getting Started

### Prerequisites
- Node.js 20+
- npm 9+

### Install all dependencies

```bash
npm run install:all
```

### Environment setup

Create `backend/.env`:
```
PORT=3001
JWT_SECRET=<run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

Create `frontend/.env`:
```
VITE_API_BASE_URL=http://localhost:3001/api
```

### Run in development

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3001`
- Health check: `http://localhost:3001/api/health`

---

## Demo Credentials

Register any account — the OTP appears in a **yellow dev banner** on the OTP screen (no SMS needed).

**Pre-set beneficiaries for fund transfers:**

| Name | Bank | Account |
|---|---|---|
| Priya Sharma | HDFC Bank | XXXXXX7890 |
| Amit Kumar | State Bank | XXXXXX3210 |
| Sneha Patel | ICICI Bank | XXXXXX4455 |
| Rajesh Verma | Punjab Natl | XXXXXX9900 |
| Meena Iyer | Axis Bank | XXXXXX2211 |

**Initial account state (every new user):**

| Field | Value |
|---|---|
| Savings balance | ₹1,00,000.00 |
| Credit card outstanding | ₹25,000.00 |
| Credit card minimum due | ₹1,250.00 |

---

## Project Structure

```
fake-bank/
├── frontend/               # Vite + React SPA
│   └── src/
│       ├── pages/          # LoginPage, RegisterPage, OtpPage, DashboardPage, PayPage, CreditCardPage
│       ├── components/     # shared/, dashboard/, pay/, creditcard/, ui/ (shadcn)
│       ├── layouts/        # AuthLayout, AppLayout
│       ├── store/          # Zustand auth store
│       ├── lib/            # axios.js (interceptors), format.js, utils.js
│       └── router/         # ProtectedRoute
└── backend/
    └── src/
        ├── routes/         # auth, user, transactions, creditCard, beneficiaries
        ├── middleware/      # auth.js (JWT), errorHandler.js
        ├── db/             # database.js (better-sqlite3 init), schema.sql
        ├── validators/     # Zod schemas
        ├── utils/          # otp.js, customerId.js, txnReference.js
        └── data/           # beneficiaries.js (hardcoded)
```

---

## API Reference

All protected routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Login, triggers OTP |
| POST | `/api/auth/verify-otp` | — | Verify OTP, returns JWT |
| POST | `/api/auth/resend-otp` | — | Resend OTP (60s cooldown) |
| GET | `/api/user/dashboard` | ✓ | Balance + recent transactions |
| GET | `/api/beneficiaries` | ✓ | List of 5 beneficiaries |
| POST | `/api/transactions/transfer` | ✓ | Fund transfer |
| GET | `/api/transactions` | ✓ | Paginated transaction history |
| POST | `/api/credit-card/pay` | ✓ | Credit card payment |

---

## Security Notes

- Passwords hashed with bcrypt (cost 12)
- JWT expiry: 1 hour — expired sessions redirect to `/login?reason=session_expired`
- OTP: 6-digit, 60s expiry, max 3 attempts, single-use
- All money arithmetic uses `toFixed(2)` on both client and server
- Fund transfers and CC payments use atomic SQLite transactions

---

## License

MIT — built for portfolio demonstration only. Not a real bank.
