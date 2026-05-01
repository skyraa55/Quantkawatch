# QuantZen Local Quickstart (Developers)

Run the full local stack, including:
- Customer Frontend (`http://localhost:5173`)
- Control Panel (`http://localhost:5176`)

## 1. Prerequisites

- Node.js `>= 20.19.0`
- `pnpm` (via Corepack is fine)
- Docker + Docker Compose

Check:

```bash
node -v
pnpm -v
docker --version
docker compose version
```

## 2. One-Time Setup

From repo root:

```bash
cp .env.example .env.local
pnpm install
```

Why these are required:
- `.env.local` is required by startup scripts.
- `pnpm install` generates `pnpm-lock.yaml` needed by Docker builds.

## 3. Start Everything

```bash
bash scripts/run-full-stack-next.sh
```

This starts backend services plus:
- Customer Frontend: `http://localhost:5173`
- Control Panel: `http://localhost:5176`

## 4. Stop Everything

```bash
docker compose -f docker-compose.yml -f docker-compose.customer.yml down
```

## 5. Common Issues

### Error: `No .env.local or .env found`

```bash
cp .env.example .env.local
```

### Error: `pnpm-lock.yaml: not found`

```bash
pnpm install
```

### Port already in use

Free ports `5173` / `5176` or run with custom ports:

```bash
CUSTOMER_FRONTEND_PORT=5177 CONTROL_PANEL_NEXT_PORT=5180 bash scripts/run-full-stack-next.sh
```

