#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

COMPOSE_ARGS=(-f docker-compose.yml -f docker-compose.customer.yml)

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

wait_for_url() {
  local label="$1"
  local url="$2"
  local retries="${3:-40}"
  local sleep_s="${4:-2}"
  local i
  for ((i=1; i<=retries; i++)); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      echo "[OK] $label is reachable: $url"
      return 0
    fi
    sleep "$sleep_s"
  done
  echo "[ERROR] $label did not become reachable: $url"
  return 1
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

# Keep demo customer DB persistent across rebuilds/recreates.
if [[ -z "${QZ_DEMO_CUSTOMER_DB_PATH:-}" || "$QZ_DEMO_CUSTOMER_DB_PATH" == /tmp/* ]]; then
  QZ_DEMO_CUSTOMER_DB_PATH="/app/config/quantzen-demo-customers.sqlite"
fi

CONTROL_PANEL_NEXT_PORT="${CONTROL_PANEL_NEXT_PORT:-5176}"
CUSTOMER_FRONTEND_PORT="${CUSTOMER_FRONTEND_PORT:-5173}"

PUBLIC_HOST="${QZ_PUBLIC_HOST:-${PUBLIC_HOST:-}}"
if [[ -z "$PUBLIC_HOST" ]]; then
  IMDS_TOKEN="$(curl -fsS --max-time 1 -X PUT -H "X-aws-ec2-metadata-token-ttl-seconds: 60" http://169.254.169.254/latest/api/token 2>/dev/null || true)"
  if [[ -n "$IMDS_TOKEN" ]]; then
    PUBLIC_HOST="$(curl -fsS --max-time 1 -H "X-aws-ec2-metadata-token: $IMDS_TOKEN" http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || true)"
  fi
fi

if [[ -n "$PUBLIC_HOST" ]]; then
  VITE_QZ_API_BASE="${VITE_QZ_API_BASE:-http://${PUBLIC_HOST}:8080}"
else
  VITE_QZ_API_BASE="${VITE_QZ_API_BASE:-http://localhost:8080}"
fi

DEFAULT_CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173,http://0.0.0.0:5173,http://localhost:5174,http://127.0.0.1:5174,http://0.0.0.0:5174,http://localhost:5176,http://127.0.0.1:5176,http://0.0.0.0:5176,http://localhost:5177,http://127.0.0.1:5177,http://0.0.0.0:5177,http://localhost:5180,http://127.0.0.1:5180,http://0.0.0.0:5180,http://localhost:5199,http://127.0.0.1:5199"
if [[ -n "$PUBLIC_HOST" ]]; then
  DEFAULT_CORS_ORIGINS="${DEFAULT_CORS_ORIGINS},http://${PUBLIC_HOST}:${CUSTOMER_FRONTEND_PORT},http://${PUBLIC_HOST}:${CONTROL_PANEL_NEXT_PORT},http://${PUBLIC_HOST}:8080"
fi
EFFECTIVE_CORS_ORIGINS="${QZ_CORS_ALLOWED_ORIGINS:-$DEFAULT_CORS_ORIGINS}"

echo "[INFO] Stopping old stack and removing orphans..."
docker compose "${COMPOSE_ARGS[@]}" down --remove-orphans || true

echo "[INFO] Building and starting full stack..."
QZ_LOCAL_SIGNING_SECRET="$QZ_LOCAL_SIGNING_SECRET" \
QZ_ADMIN_API_KEY="$QZ_ADMIN_API_KEY" \
QZ_INTERNAL_ENFORCEMENT_TOKEN="$QZ_INTERNAL_ENFORCEMENT_TOKEN" \
QZ_RSA_PRIVATE_KEY_PEM="$QZ_RSA_PRIVATE_KEY_PEM" \
QZ_RSA_PUBLIC_KEY_PEM="$QZ_RSA_PUBLIC_KEY_PEM" \
QZ_DEMO_CUSTOMER_DB_PATH="$QZ_DEMO_CUSTOMER_DB_PATH" \
QZ_CORS_ALLOWED_ORIGINS="$EFFECTIVE_CORS_ORIGINS" \
VITE_QZ_API_BASE="$VITE_QZ_API_BASE" \
CONTROL_PANEL_NEXT_PORT="$CONTROL_PANEL_NEXT_PORT" \
CUSTOMER_FRONTEND_PORT="$CUSTOMER_FRONTEND_PORT" \
docker compose "${COMPOSE_ARGS[@]}" up -d --build \
  kong-db \
  kong-migrations \
  redis \
  payment-service \
  quantzen-middleware \
  kong \
  api-gateway \
  control-plane-ui-next \
  customer-frontend

echo "[INFO] Waiting for services..."
wait_for_url "Middleware health" "http://localhost:4001/healthz"
wait_for_url "Gateway health" "http://localhost:8080/healthz"
wait_for_url "Kong Admin" "http://localhost:8001/status"

echo "[INFO] Running Kong initialization..."
bash scripts/kong/setup.sh

echo "[INFO] Final container status:"
docker compose "${COMPOSE_ARGS[@]}" ps

echo
echo "[DONE] Full stack is ready"
echo "       Customer frontend: http://localhost:${CUSTOMER_FRONTEND_PORT}"
echo "       Control panel:     http://localhost:${CONTROL_PANEL_NEXT_PORT}"
echo "       API gateway:       http://localhost:8080"
echo "       Middleware:        http://localhost:4001"
if [[ -n "$PUBLIC_HOST" ]]; then
  echo
  echo "       Public customer:   http://${PUBLIC_HOST}:${CUSTOMER_FRONTEND_PORT}"
  echo "       Public control:    http://${PUBLIC_HOST}:${CONTROL_PANEL_NEXT_PORT}"
  echo "       Public gateway:    http://${PUBLIC_HOST}:8080"
fi
