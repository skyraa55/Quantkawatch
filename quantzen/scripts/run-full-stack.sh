#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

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

ENV_FILE=".env.local"
if [[ ! -f "$ENV_FILE" ]]; then
  ENV_FILE=".env"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[ERROR] No .env.local or .env found in $ROOT_DIR"
  echo "[ACTION] Create one from .env.example first."
  exit 1
fi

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

echo "[INFO] Starting full stack (backend + control panel + customer frontend)..."
QZ_LOCAL_SIGNING_SECRET="$QZ_LOCAL_SIGNING_SECRET" \
QZ_ADMIN_API_KEY="$QZ_ADMIN_API_KEY" \
QZ_INTERNAL_ENFORCEMENT_TOKEN="$QZ_INTERNAL_ENFORCEMENT_TOKEN" \
QZ_RSA_PRIVATE_KEY_PEM="$QZ_RSA_PRIVATE_KEY_PEM" \
QZ_RSA_PUBLIC_KEY_PEM="$QZ_RSA_PUBLIC_KEY_PEM" \
docker compose -f docker-compose.yml -f docker-compose.customer.yml up -d --build

echo "[INFO] Verifying container status..."
docker compose -f docker-compose.yml -f docker-compose.customer.yml ps

echo
echo "[DONE] Full stack started"
echo "       Customer frontend: http://localhost:5173"
echo "       New control panel: http://localhost:5176"
echo "       API gateway:       http://localhost:8080/healthz"
echo "       Middleware:        http://localhost:4001/healthz"
