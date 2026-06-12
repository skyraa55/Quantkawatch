#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE=".env.local"
if [[ ! -f "$ENV_FILE" ]]; then
  ENV_FILE=".env"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[ERROR] No .env.local or .env found in $ROOT_DIR"
  echo "[ACTION] Create one from .env.example first."
  exit 1
fi

is_placeholder() {
  local value="${1:-}"
  local normalized
  normalized="$(printf '%s' "$value" | tr '[:upper:]' '[:lower:]')"

  if [[ -z "$value" ]]; then
    return 0
  fi

  if [[ "$normalized" == *"placeholder"* || "$normalized" == *"__replace"* || "$normalized" == *"changeme"* ]]; then
    return 0
  fi

  return 1
}

kill_port() {
  local port="$1"
  local pids=""

  if command -v lsof >/dev/null 2>&1; then
    pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  elif command -v ss >/dev/null 2>&1; then
    pids="$(ss -ltnp "( sport = :$port )" 2>/dev/null | sed -n 's/.*pid=\([0-9]\+\).*/\1/p' | sort -u || true)"
  fi

  if [[ -n "$pids" ]]; then
    echo "[INFO] Freeing port $port (PIDs: $pids)"
    kill $pids 2>/dev/null || true
    sleep 1
    kill -9 $pids 2>/dev/null || true
  fi
}

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

if is_placeholder "${QZ_LOCAL_SIGNING_SECRET:-}"; then
  QZ_LOCAL_SIGNING_SECRET="local-signing-$(openssl rand -hex 24)"
  echo "[INFO] Generated local QZ_LOCAL_SIGNING_SECRET"
fi

if is_placeholder "${QZ_ADMIN_API_KEY:-}"; then
  QZ_ADMIN_API_KEY="local-admin-$(openssl rand -hex 16)"
  echo "[INFO] Generated local QZ_ADMIN_API_KEY"
fi

if is_placeholder "${QZ_INTERNAL_ENFORCEMENT_TOKEN:-}"; then
  QZ_INTERNAL_ENFORCEMENT_TOKEN="local-internal-$(openssl rand -hex 24)"
  echo "[INFO] Generated local QZ_INTERNAL_ENFORCEMENT_TOKEN"
fi

if is_placeholder "${QZ_RSA_PRIVATE_KEY_PEM:-}" || is_placeholder "${QZ_RSA_PUBLIC_KEY_PEM:-}"; then
  KEY_DIR="/tmp/quantzen-keys"
  mkdir -p "$KEY_DIR"
  PRIVATE_KEY_FILE="$KEY_DIR/qz-private.pem"
  PUBLIC_KEY_FILE="$KEY_DIR/qz-public.pem"

  openssl genrsa -out "$PRIVATE_KEY_FILE" 2048 >/dev/null 2>&1
  openssl rsa -in "$PRIVATE_KEY_FILE" -pubout -out "$PUBLIC_KEY_FILE" >/dev/null 2>&1

  QZ_RSA_PRIVATE_KEY_PEM="$(cat "$PRIVATE_KEY_FILE")"
  QZ_RSA_PUBLIC_KEY_PEM="$(cat "$PUBLIC_KEY_FILE")"

  echo "[INFO] Generated local RSA key pair in $KEY_DIR"
fi

CONTROL_PANEL_NEXT_PORT="${CONTROL_PANEL_NEXT_PORT:-5176}"
CUSTOMER_FRONTEND_PORT="${CUSTOMER_FRONTEND_PORT:-5173}"
API_GATEWAY_PORT="${API_GATEWAY_PORT:-8080}"
MIDDLEWARE_PORT="${MIDDLEWARE_PORT:-4001}"
PAYMENT_SERVICE_PORT="${PAYMENT_SERVICE_PORT:-4010}"
REDIS_PORT="${REDIS_PORT:-6379}"

echo "[INFO] Cleaning old stack (including customer compose)..."
docker compose -f docker-compose.yml -f docker-compose.customer.yml down --remove-orphans || true

echo "[INFO] Freeing known stack ports if occupied..."
kill_port "$CONTROL_PANEL_NEXT_PORT"
kill_port "$CUSTOMER_FRONTEND_PORT"
kill_port "$API_GATEWAY_PORT"
kill_port "$MIDDLEWARE_PORT"
kill_port "$PAYMENT_SERVICE_PORT"
kill_port "$REDIS_PORT"

DEFAULT_CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173,http://0.0.0.0:5173,http://localhost:5174,http://127.0.0.1:5174,http://0.0.0.0:5174,http://localhost:5176,http://127.0.0.1:5176,http://0.0.0.0:5176,http://localhost:5177,http://127.0.0.1:5177,http://0.0.0.0:5177,http://localhost:5199,http://127.0.0.1:5199"
EFFECTIVE_CORS_ORIGINS="${QZ_CORS_ALLOWED_ORIGINS:-$DEFAULT_CORS_ORIGINS}"
REQUIRED_CORS_ORIGINS=(
  "http://localhost:5173"
  "http://127.0.0.1:5173"
  "http://0.0.0.0:5173"
  "http://localhost:5174"
  "http://127.0.0.1:5174"
  "http://0.0.0.0:5174"
  "http://localhost:5176"
  "http://127.0.0.1:5176"
  "http://0.0.0.0:5176"
  "http://localhost:5177"
  "http://127.0.0.1:5177"
  "http://0.0.0.0:5177"
  "http://localhost:5199"
  "http://127.0.0.1:5199"
)
for origin in "${REQUIRED_CORS_ORIGINS[@]}"; do
  if [[ ",$EFFECTIVE_CORS_ORIGINS," != *",$origin,"* ]]; then
    EFFECTIVE_CORS_ORIGINS="${EFFECTIVE_CORS_ORIGINS},${origin}"
  fi
done

echo "[INFO] Starting full stack (backend + new control panel + customer frontend)..."
QZ_LOCAL_SIGNING_SECRET="$QZ_LOCAL_SIGNING_SECRET" \
QZ_ADMIN_API_KEY="$QZ_ADMIN_API_KEY" \
QZ_INTERNAL_ENFORCEMENT_TOKEN="$QZ_INTERNAL_ENFORCEMENT_TOKEN" \
QZ_RSA_PRIVATE_KEY_PEM="$QZ_RSA_PRIVATE_KEY_PEM" \
QZ_RSA_PUBLIC_KEY_PEM="$QZ_RSA_PUBLIC_KEY_PEM" \
QZ_CORS_ALLOWED_ORIGINS="$EFFECTIVE_CORS_ORIGINS" \
VITE_QZ_API_BASE="${VITE_QZ_API_BASE:-http://localhost:8080}" \
CONTROL_PANEL_NEXT_PORT="$CONTROL_PANEL_NEXT_PORT" \
CUSTOMER_FRONTEND_PORT="$CUSTOMER_FRONTEND_PORT" \
docker compose -f docker-compose.yml -f docker-compose.customer.yml up -d --build \
  redis \
  payment-service \
  quantzen-middleware \
  api-gateway \
  control-plane-ui-next \
  customer-frontend

echo "[INFO] Verifying container status..."
docker compose -f docker-compose.yml -f docker-compose.customer.yml ps

echo
echo "[DONE] New control panel: http://localhost:${CONTROL_PANEL_NEXT_PORT}"
echo "[DONE] Customer frontend: http://localhost:${CUSTOMER_FRONTEND_PORT}"
echo "[TIP] API gateway health: http://localhost:8080/healthz"
