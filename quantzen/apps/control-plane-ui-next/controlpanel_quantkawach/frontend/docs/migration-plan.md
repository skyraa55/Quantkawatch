# QuantKawach Control Panel Migration Plan (Current -> New UI)

## 1) Where Backend Exists
- Existing middleware/backend API for the control panel lives in:
  - `apps/quantzen-middleware/src/core/build-app.ts`
- Legacy frontend compatibility APIs live in:
  - `apps/quantzen-middleware/src/core/frontend-compat-routes.ts`
- The new control panel frontend should continue using the middleware API (`/api/*`) as the source of truth.

## 2) Where to Keep the New UI (Recommended)
Keep the new UI in an isolated app package until final cutover:
- `apps/control-plane-ui-next/controlpanel_quantkawach/frontend`

Why this is safest:
- Current production/frontend remains untouched.
- We can validate endpoint parity page-by-page.
- Rollback is immediate (switch traffic back to old app).

## 3) Migration Phases
1. API parity phase (completed for major control-panel pages)
- Wire each page to existing middleware endpoints.
- Ensure all action buttons perform real API calls.

2. Auth/RBAC hardening phase
- Replace demo/in-memory auth flows with backend endpoints.
- Keep role and permission models backward-compatible.

3. Data persistence phase
- Persist frontend auth/admin state across refresh (implemented via Zustand `persist`).
- Move persistence to backend DB when auth APIs are ready.

4. Cutover phase
- UAT on new UI with real middleware APIs.
- Route switch (reverse-proxy or deployment alias).
- Keep old UI for a short rollback window.

## 4) Config Required
Create `.env` in the new frontend from `.env.example`:
- `VITE_QZ_API_BASE` (middleware base URL)
- `VITE_QZ_ADMIN_API_KEY` (required for policy save/rollback)

## 5) Verification Checklist Before Cutover
- Dashboard telemetry loads without mock data.
- Transactions list + detail modal work.
- Services create/update and policy diagnostics work.
- Policies refresh/save/rollback work with admin key.
- Crypto/Keys/Identities/Devices/Sessions/Step-Up pages show live data.
- RBAC route guards still block unauthorized routes.
- Session timeout behavior remains unchanged.

## 6) Runtime Notes
- This UI uses Vite 8; Node `>= 20.19` is required to run full Vite build/dev commands.
