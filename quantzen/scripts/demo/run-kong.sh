#!/usr/bin/env bash
set -euo pipefail

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

require_cmd() {
  local name="$1"
  if ! command -v "$name" >/dev/null 2>&1; then
    echo "[ERROR] Required dependency missing: $name"
    echo "[ACTION] Install $name and rerun scripts/demo/run-kong.sh"
    exit 1
  fi
}

require_cmd node
require_cmd jq
require_cmd curl
require_cmd docker

CONTROL_BASE="${QZ_SDK_BASE_URL:-http://localhost:8080}"
KONG_BASE="${QZ_KONG_BASE_URL:-http://localhost:8000}"
KONG_ADMIN_URL="${KONG_ADMIN_URL:-http://localhost:8001}"
SECRET="${QZ_LOCAL_SIGNING_SECRET:-}"
ADMIN_KEY="${QZ_ADMIN_API_KEY:-}"

if [[ -z "$SECRET" ]]; then
  echo "[ERROR] QZ_LOCAL_SIGNING_SECRET is not set."
  echo "[ACTION] Set QZ_LOCAL_SIGNING_SECRET in .env."
  exit 1
fi

if [[ -z "$ADMIN_KEY" ]]; then
  echo "[ERROR] QZ_ADMIN_API_KEY is not set."
  echo "[ACTION] Set QZ_ADMIN_API_KEY in .env."
  exit 1
fi

wait_http_ok() {
  local url="$1"
  local attempts=0
  until curl -fsS "$url" >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 60 ]]; then
      echo "[ERROR] Endpoint not ready: $url"
      exit 1
    fi
    sleep 1
  done
}

wait_control_api() {
  local attempts=0
  until curl -fsS "$CONTROL_BASE/api/policies" >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 60 ]]; then
      echo "[ERROR] Control API not ready at $CONTROL_BASE/api/policies"
      echo "[ACTION] Run: docker compose logs --tail=200 api-gateway quantzen-middleware"
      exit 1
    fi
    sleep 1
  done
}

print_response() {
  local response="$1"
  if echo "$response" | jq . >/dev/null 2>&1; then
    echo "$response" | jq .
  else
    echo "[ERROR] Non-JSON response:"
    echo "$response"
    exit 1
  fi
}

sign_payload() {
  local profile="$1"
  local alg="$2"
  local payload="$3"

  docker compose exec -T -w /app/apps/quantzen-middleware quantzen-middleware node - "$profile" "$alg" "$payload" <<'NODE'
const { createHmac, createSign } = require("node:crypto");

const [profile, alg, payloadJson] = process.argv.slice(2);
const payload = JSON.parse(payloadJson);
const secret = process.env.QZ_LOCAL_SIGNING_SECRET;
const privateKeyPem = process.env.QZ_RSA_PRIVATE_KEY_PEM;
const mlDsaSeed = process.env.QZ_ML_DSA_SEED_B64URL;

function canonicalPayment(body) {
  return JSON.stringify({
    amount: body.amount,
    beneficiary: body.beneficiary,
    account: body.account,
    timestamp: body.timestamp,
    nonce: body.nonce,
    user_id: body.user_id,
    session_id: body.session_id,
    device_id: body.device_id,
    channel: body.channel,
    step_up_token: body.step_up_token
  });
}

function canonicalNetbanking(body) {
  return JSON.stringify({
    profile: "netbanking-transfer-v1",
    amount: body.amount,
    currency: body.currency,
    payer_account: body.payer_account,
    payee_account: body.payee_account,
    beneficiary_id: body.beneficiary_id,
    channel: body.channel,
    transaction_type: body.transaction_type,
    customer_id: body.customer_id,
    session_id: body.session_id,
    user_id: body.user_id,
    device_id: body.device_id,
    step_up_token: body.step_up_token,
    timestamp: body.timestamp,
    nonce: body.nonce
  });
}

function signHmac(text) {
  return createHmac("sha256", secret).update(text).digest("base64url");
}

function signRsa(text) {
  if (!privateKeyPem) {
    throw new Error("QZ_RSA_PRIVATE_KEY_PEM is not set in middleware runtime");
  }
  const signer = createSign("sha256");
  signer.update(text);
  signer.end();
  return signer.sign(privateKeyPem).toString("base64url");
}

async function signMlDsa(text) {
  if (!mlDsaSeed) {
    throw new Error("QZ_ML_DSA_SEED_B64URL is not set in middleware runtime");
  }
  const module = await import("@noble/post-quantum/ml-dsa.js");
  const { ml_dsa65 } = module;
  const seed = Buffer.from(mlDsaSeed.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const { secretKey } = ml_dsa65.keygen(seed);
  const msg = new TextEncoder().encode(text);
  return Buffer.from(ml_dsa65.sign(msg, secretKey)).toString("base64url");
}

async function main() {
  const canonical = profile === "netbanking-transfer-v1" ? canonicalNetbanking(payload) : canonicalPayment(payload);

  if (alg === "hmac-sha256") {
    process.stdout.write(signHmac(canonical));
    return;
  }
  if (alg === "rsa") {
    process.stdout.write(signRsa(canonical));
    return;
  }
  if (alg === "ml-dsa") {
    process.stdout.write(await signMlDsa(canonical));
    return;
  }
  if (alg === "hybrid") {
    process.stdout.write(`hmac=${signHmac(canonical)};ml-dsa=${await signMlDsa(canonical)}`);
    return;
  }
  throw new Error(`unsupported_algorithm:${alg}`);
}

main().catch((error) => {
  console.error(`[ERROR] signer failed: ${error instanceof Error ? error.message : "unknown_error"}`);
  process.exit(4);
});
NODE
}

post_kong() {
  local path="$1"
  local payload="$2"
  local signature="${3:-}"
  local timestamp="${4:-}"
  local nonce="${5:-}"
  local alg="${6:-}"

  local args=(-sS -X POST "$KONG_BASE$path" -H "content-type: application/json" -d "$payload")
  [[ -n "$signature" ]] && args+=(-H "x-qz-signature: $signature")
  [[ -n "$timestamp" ]] && args+=(-H "x-qz-timestamp: $timestamp")
  [[ -n "$nonce" ]] && args+=(-H "x-qz-nonce: $nonce")
  [[ -n "$alg" ]] && args+=(-H "x-qz-alg: $alg")
  curl "${args[@]}"
}

set_strict_mode() {
  local current payload attempts=0
  until current="$(curl -fsS "$CONTROL_BASE/api/policies" 2>/dev/null)"; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 20 ]]; then
      echo "[ERROR] Unable to read policy config from control plane."
      exit 1
    fi
    sleep 1
  done
  payload="$(echo "$current" | jq '.signature_required_for_all_transactions = true | .rules = []')"
  attempts=0
  until curl -fsS -X PUT "$CONTROL_BASE/api/policies" \
      -H "content-type: application/json" \
      -H "x-qz-admin-key: $ADMIN_KEY" \
      -d "$payload" >/dev/null; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 20 ]]; then
      echo "[ERROR] Failed to enable strict mode."
      exit 1
    fi
    sleep 1
  done
}

configure_services() {
  local services payment_id netbanking_id
  services="$(curl -fsS "$CONTROL_BASE/api/services?environment=local")"
  payment_id="$(echo "$services" | jq -r '.services[] | select(.route_prefix=="/api/payment") | .service_id' | head -n1)"
  netbanking_id="$(echo "$services" | jq -r '.services[] | select(.route_prefix=="/api/netbanking/transfer") | .service_id' | head -n1)"

  curl -fsS -X PUT "$CONTROL_BASE/api/services/$payment_id" \
    -H "content-type: application/json" \
    -d '{"allowed_algorithms":["hmac-sha256","rsa","hybrid","ml-dsa"],"pqc_required":false,"enforcement_mode":"enforce","hybrid_required_components":["hmac-sha256","rsa"]}' >/dev/null

  curl -fsS -X PUT "$CONTROL_BASE/api/services/$netbanking_id" \
    -H "content-type: application/json" \
    -d '{"allowed_algorithms":["hmac-sha256","rsa","hybrid","ml-dsa"],"pqc_required":true,"enforcement_mode":"enforce","hybrid_required_components":["hmac-sha256","ml-dsa"]}' >/dev/null
}

wait_http_ok "$CONTROL_BASE/health"
wait_http_ok "$KONG_ADMIN_URL/status"
wait_control_api
bash scripts/kong/setup.sh >/dev/null

echo
echo "0) Enable strict mode"
set_strict_mode
configure_services
print_response "$(curl -fsS "$CONTROL_BASE/api/policies")"

echo
echo "1) Valid HMAC payment through Kong"
NOW="$(date +%s%3N)"
NONCE="kong-pay-$(date +%s%N)"
PAYLOAD='{"amount":1200,"beneficiary":"alice","account":"ACC-009","user_id":"CUS-KONG-01","session_id":"SESS-KONG-01","device_id":"DEV-KONG-01","channel":"netbanking"}'
TO_SIGN="$(jq -nc --argjson amount 1200 --arg beneficiary "alice" --arg account "ACC-009" --arg user_id "CUS-KONG-01" --arg session_id "SESS-KONG-01" --arg device_id "DEV-KONG-01" --arg channel "netbanking" --argjson timestamp "$NOW" --arg nonce "$NONCE" '{amount:$amount,beneficiary:$beneficiary,account:$account,user_id:$user_id,session_id:$session_id,device_id:$device_id,channel:$channel,timestamp:$timestamp,nonce:$nonce}')"
SIG="$(sign_payload "payment-v1" "hmac-sha256" "$TO_SIGN")"
print_response "$(post_kong "/api/payment" "$PAYLOAD" "$SIG" "$NOW" "$NONCE" "hmac-sha256")"

echo
echo "2) Replay attack through Kong"
print_response "$(post_kong "/api/payment" "$PAYLOAD" "$SIG" "$NOW" "$NONCE" "hmac-sha256")"

echo
echo "3) Tampered payload through Kong"
NOW_TAMPER="$(date +%s%3N)"
NONCE_TAMPER="kong-pay-tamper-$(date +%s%N)"
ORIGINAL_TAMPER_SIGN="$(jq -nc --argjson amount 1200 --arg beneficiary "alice" --arg account "ACC-009" --argjson timestamp "$NOW_TAMPER" --arg nonce "$NONCE_TAMPER" '{amount:$amount,beneficiary:$beneficiary,account:$account,timestamp:$timestamp,nonce:$nonce}')"
SIG_TAMPER="$(sign_payload "payment-v1" "hmac-sha256" "$ORIGINAL_TAMPER_SIGN")"
TAMPERED='{"amount":9999,"beneficiary":"alice","account":"ACC-009","user_id":"CUS-KONG-01","session_id":"SESS-KONG-01","device_id":"DEV-KONG-01","channel":"netbanking"}'
print_response "$(post_kong "/api/payment" "$TAMPERED" "$SIG_TAMPER" "$NOW_TAMPER" "$NONCE_TAMPER" "hmac-sha256")"

echo
echo "4) Missing headers through Kong"
print_response "$(post_kong "/api/payment" "$PAYLOAD")"

echo
echo "5) Wrong algorithm through Kong"
print_response "$(post_kong "/api/payment" "$PAYLOAD" "abc" "$NOW" "wrong-alg-$(date +%s)" "unknown-alg")"

echo
echo "6) PQC-required violation (HMAC on netbanking)"
configure_services
NOW2="$(date +%s%3N)"
NONCE2="kong-nb-hmac-$(date +%s%N)"
NB_SIGN="$(jq -nc \
  --argjson amount 4300 --arg currency "INR" --arg payer_account "PAYER-001" --arg payee_account "PAYEE-889" --arg beneficiary_id "BEN-431" \
  --arg channel "netbanking" --arg transaction_type "transfer" --arg customer_id "CUS-12" --arg session_id "SESS-700" \
  --arg user_id "CUS-12" --arg device_id "DEV-KONG-02" \
  --argjson timestamp "$NOW2" --arg nonce "$NONCE2" \
  '{amount:$amount,currency:$currency,payer_account:$payer_account,payee_account:$payee_account,beneficiary_id:$beneficiary_id,channel:$channel,transaction_type:$transaction_type,customer_id:$customer_id,session_id:$session_id,user_id:$user_id,device_id:$device_id,timestamp:$timestamp,nonce:$nonce}')"
NB_SIG_HMAC="$(sign_payload "netbanking-transfer-v1" "hmac-sha256" "$NB_SIGN")"
print_response "$(post_kong "/api/netbanking/transfer" "$NB_SIGN" "$NB_SIG_HMAC" "$NOW2" "$NONCE2" "hmac-sha256")"

echo
echo "7) Hybrid success through Kong (hmac+ml-dsa)"
NOW3="$(date +%s%3N)"
NONCE3="kong-nb-hybrid-$(date +%s%N)"
NB_HYBRID_SIGN="$(echo "$NB_SIGN" | jq --argjson timestamp "$NOW3" --arg nonce "$NONCE3" '.timestamp=$timestamp | .nonce=$nonce')"
NB_SIG_HYBRID="$(sign_payload "netbanking-transfer-v1" "hybrid" "$NB_HYBRID_SIGN")"
print_response "$(post_kong "/api/netbanking/transfer" "$NB_HYBRID_SIGN" "$NB_SIG_HYBRID" "$NOW3" "$NONCE3" "hybrid")"

echo
echo "8) Monitor mode service allows violation but marks would_block"
PAYMENT_ID="$(curl -fsS "$CONTROL_BASE/api/services?environment=local" | jq -r '.services[] | select(.route_prefix=="/api/payment") | .service_id' | head -n1)"
curl -fsS -X PUT "$CONTROL_BASE/api/services/$PAYMENT_ID" \
  -H "content-type: application/json" \
  -d '{"enforcement_mode":"monitor","allowed_algorithms":["rsa"]}' >/dev/null
NOW4="$(date +%s%3N)"
NONCE4="kong-monitor-$(date +%s%N)"
MON_SIGN="$(jq -nc --argjson amount 1400 --arg beneficiary "bob" --arg account "ACC-100" --arg user_id "CUS-KONG-02" --arg session_id "SESS-KONG-02" --arg device_id "DEV-KONG-03" --arg channel "netbanking" --argjson timestamp "$NOW4" --arg nonce "$NONCE4" '{amount:$amount,beneficiary:$beneficiary,account:$account,user_id:$user_id,session_id:$session_id,device_id:$device_id,channel:$channel,timestamp:$timestamp,nonce:$nonce}')"
MON_SIG="$(sign_payload "payment-v1" "hmac-sha256" "$MON_SIGN")"
print_response "$(post_kong "/api/payment" '{"amount":1400,"beneficiary":"bob","account":"ACC-100","user_id":"CUS-KONG-02","session_id":"SESS-KONG-02","device_id":"DEV-KONG-03","channel":"netbanking"}' "$MON_SIG" "$NOW4" "$NONCE4" "hmac-sha256")"

echo
echo "9) Audit report after Kong scenarios"
print_response "$(curl -fsS "$CONTROL_BASE/api/audit/report")"
