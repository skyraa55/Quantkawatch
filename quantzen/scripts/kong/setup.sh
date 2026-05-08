#!/usr/bin/env bash
set -euo pipefail

read_env_value() {
  local key="$1"
  local file
  for file in .env.local .env; do
    if [[ -f "$file" ]]; then
      sed -n "s/^${key}=//p" "$file" | head -n1
      return 0
    fi
  done
}

require_cmd() {
  local name="$1"
  if ! command -v "$name" >/dev/null 2>&1; then
    echo "[ERROR] Required dependency missing: $name"
    echo "[ACTION] Install $name and rerun scripts/kong/setup.sh"
    exit 1
  fi
}

require_cmd curl
require_cmd jq

KONG_ADMIN_URL="${KONG_ADMIN_URL:-http://localhost:8001}"
INTERNAL_TOKEN="${QZ_INTERNAL_ENFORCEMENT_TOKEN:-$(read_env_value QZ_INTERNAL_ENFORCEMENT_TOKEN)}"
QZ_ENV="${QZ_ENVIRONMENT:-$(read_env_value QZ_ENVIRONMENT)}"
QZ_ENV="${QZ_ENV:-local}"

if [[ -z "$INTERNAL_TOKEN" ]]; then
  echo "[ERROR] QZ_INTERNAL_ENFORCEMENT_TOKEN is not set."
  echo "[ACTION] Set QZ_INTERNAL_ENFORCEMENT_TOKEN in .env and restart containers."
  exit 1
fi

wait_for_kong() {
  local tries=0
  until curl -fsS "$KONG_ADMIN_URL/status" >/dev/null 2>&1; do
    tries=$((tries + 1))
    if [[ $tries -gt 60 ]]; then
      echo "[ERROR] Kong admin API is not reachable at $KONG_ADMIN_URL"
      echo "[ACTION] Run: docker compose logs --tail=200 quantzen-kong"
      exit 1
    fi
    sleep 1
  done
}

wait_for_kong

echo "Configuring Kong service and routes..."
curl -fsS -X PUT "$KONG_ADMIN_URL/services/quantzen-upstream" \
  --data "name=quantzen-upstream" \
  --data "url=http://payment-service:4010" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-payment-route" \
  --data "name=quantzen-payment-route" \
  --data "paths[]=/api/payment" \
  --data "strip_path=false" \
  --data "service.name=quantzen-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/services/quantzen-control-upstream" \
  --data "name=quantzen-control-upstream" \
  --data "url=http://quantzen-middleware:4001" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-sdk-sign-route" \
  --data "name=quantzen-sdk-sign-route" \
  --data "paths[]=/api/sdk/sign" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-audit-route" \
  --data "name=quantzen-audit-route" \
  --data "paths[]=/api/audit" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-transactions-route" \
  --data "name=quantzen-transactions-route" \
  --data "paths[]=/api/transactions" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-receipts-route" \
  --data "name=quantzen-receipts-route" \
  --data "paths[]=/api/receipts" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-session-route" \
  --data "name=quantzen-session-route" \
  --data "paths[]=/api/session" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-sessions-route" \
  --data "name=quantzen-sessions-route" \
  --data "paths[]=/api/sessions" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-identities-route" \
  --data "name=quantzen-identities-route" \
  --data "paths[]=/api/identities" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-devices-route" \
  --data "name=quantzen-devices-route" \
  --data "paths[]=/api/devices" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-stepup-route" \
  --data "name=quantzen-stepup-route" \
  --data "paths[]=/api/stepup" \
  --data "strip_path=false" \
  --data "service.name=quantzen-control-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-netbanking-route" \
  --data "name=quantzen-netbanking-route" \
  --data "paths[]=/api/netbanking/transfer" \
  --data "strip_path=false" \
  --data "service.name=quantzen-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-upi-route" \
  --data "name=quantzen-upi-route" \
  --data "paths[]=/api/upi/pay" \
  --data "paths[]=/api/upi/create" \
  --data "paths[]=/api/upi/status" \
  --data "strip_path=false" \
  --data "service.name=quantzen-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-card-credit-route" \
  --data "name=quantzen-card-credit-route" \
  --data "paths[]=/api/card/credit/pay" \
  --data "strip_path=false" \
  --data "service.name=quantzen-upstream" >/dev/null

curl -fsS -X PUT "$KONG_ADMIN_URL/routes/quantzen-card-debit-route" \
  --data "name=quantzen-card-debit-route" \
  --data "paths[]=/api/card/debit/pay" \
  --data "strip_path=false" \
  --data "service.name=quantzen-upstream" >/dev/null

ensure_cors_plugin_on_route() {
  local route_name="$1"
  local existing_cors_id

  existing_cors_id="$(
    curl -fsS "$KONG_ADMIN_URL/routes/$route_name/plugins" \
      | jq -r '.data[] | select(.name=="cors") | .id' \
      | head -n1
  )"

  if [[ -n "$existing_cors_id" && "$existing_cors_id" != "null" ]]; then
    curl -fsS -X PATCH "$KONG_ADMIN_URL/plugins/$existing_cors_id" \
      --data "config.origins[]=http://localhost:5173" \
      --data "config.origins[]=http://localhost:5175" \
      --data "config.origins[]=http://127.0.0.1:5173" \
      --data "config.origins[]=http://127.0.0.1:5175" \
      --data "config.methods[]=GET" \
      --data "config.methods[]=POST" \
      --data "config.methods[]=OPTIONS" \
      --data "config.headers[]=Accept" \
      --data "config.headers[]=Accept-Version" \
      --data "config.headers[]=Content-Type" \
      --data "config.headers[]=Authorization" \
      --data "config.headers[]=x-qz-signature" \
      --data "config.headers[]=x-qz-timestamp" \
      --data "config.headers[]=x-qz-nonce" \
      --data "config.headers[]=x-qz-alg" \
      --data "config.exposed_headers[]=x-kong-request-id" \
      --data "config.max_age=3600" \
      --data "config.credentials=false" \
      --data "config.preflight_continue=false" >/dev/null
  else
    curl -fsS -X POST "$KONG_ADMIN_URL/routes/$route_name/plugins" \
      --data "name=cors" \
      --data "config.origins[]=http://localhost:5173" \
      --data "config.origins[]=http://localhost:5175" \
      --data "config.origins[]=http://127.0.0.1:5173" \
      --data "config.origins[]=http://127.0.0.1:5175" \
      --data "config.methods[]=GET" \
      --data "config.methods[]=POST" \
      --data "config.methods[]=OPTIONS" \
      --data "config.headers[]=Accept" \
      --data "config.headers[]=Accept-Version" \
      --data "config.headers[]=Content-Type" \
      --data "config.headers[]=Authorization" \
      --data "config.headers[]=x-qz-signature" \
      --data "config.headers[]=x-qz-timestamp" \
      --data "config.headers[]=x-qz-nonce" \
      --data "config.headers[]=x-qz-alg" \
      --data "config.exposed_headers[]=x-kong-request-id" \
      --data "config.max_age=3600" \
      --data "config.credentials=false" \
      --data "config.preflight_continue=false" >/dev/null
  fi
}

existing_plugin_id="$(
  curl -fsS "$KONG_ADMIN_URL/services/quantzen-upstream/plugins" \
    | jq -r '.data[] | select(.name=="quantzen-enforcer") | .id' \
    | head -n1
)"

if [[ -n "$existing_plugin_id" && "$existing_plugin_id" != "null" ]]; then
  curl -fsS -X PATCH "$KONG_ADMIN_URL/plugins/$existing_plugin_id" \
    --data "config.enforcement_url=http://quantzen-middleware:4001/internal/enforce" \
    --data "config.config_snapshot_url=http://quantzen-middleware:4001/internal/config/snapshot" \
    --data "config.environment=$QZ_ENV" \
    --data "config.internal_token=$INTERNAL_TOKEN" \
    --data "config.config_ttl_seconds=10" \
    --data "config.timeout_ms=3000" \
    --data "config.fail_open_monitor_disabled=true" \
    --data "config.default_fail_open=false" \
    --data "config.inject_upstream_headers=true" >/dev/null
else
  curl -fsS -X POST "$KONG_ADMIN_URL/services/quantzen-upstream/plugins" \
    --data "name=quantzen-enforcer" \
    --data "config.enforcement_url=http://quantzen-middleware:4001/internal/enforce" \
    --data "config.config_snapshot_url=http://quantzen-middleware:4001/internal/config/snapshot" \
    --data "config.environment=$QZ_ENV" \
    --data "config.internal_token=$INTERNAL_TOKEN" \
    --data "config.config_ttl_seconds=10" \
    --data "config.timeout_ms=3000" \
    --data "config.fail_open_monitor_disabled=true" \
    --data "config.default_fail_open=false" \
    --data "config.inject_upstream_headers=true" >/dev/null
fi

ensure_cors_plugin_on_route "quantzen-payment-route"
ensure_cors_plugin_on_route "quantzen-netbanking-route"
ensure_cors_plugin_on_route "quantzen-upi-route"
ensure_cors_plugin_on_route "quantzen-card-credit-route"
ensure_cors_plugin_on_route "quantzen-card-debit-route"
ensure_cors_plugin_on_route "quantzen-sdk-sign-route"
ensure_cors_plugin_on_route "quantzen-audit-route"
ensure_cors_plugin_on_route "quantzen-transactions-route"
ensure_cors_plugin_on_route "quantzen-receipts-route"
ensure_cors_plugin_on_route "quantzen-session-route"
ensure_cors_plugin_on_route "quantzen-sessions-route"
ensure_cors_plugin_on_route "quantzen-identities-route"
ensure_cors_plugin_on_route "quantzen-devices-route"
ensure_cors_plugin_on_route "quantzen-stepup-route"

echo "Kong bootstrap complete."
echo "Proxy endpoint: http://localhost:8000"
