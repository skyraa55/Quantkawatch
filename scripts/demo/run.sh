#!/usr/bin/env bash
set -euo pipefail

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

BASE_URL="${QZ_SDK_BASE_URL:-http://localhost:8080}"
SECRET="${QZ_LOCAL_SIGNING_SECRET:-}"
ADMIN_KEY="${QZ_ADMIN_API_KEY:-}"
RSA_PRIVATE_KEY_PATH_RAW="${QZ_RSA_PRIVATE_KEY_PATH:-config/keys/rsa-private.pem}"
RSA_PRIVATE_KEY_PATH="$RSA_PRIVATE_KEY_PATH_RAW"
if [[ "$RSA_PRIVATE_KEY_PATH_RAW" == /app/config/* ]]; then
  RSA_PRIVATE_KEY_PATH=".$(echo "$RSA_PRIVATE_KEY_PATH_RAW" | sed 's#^/app##')"
fi

require_cmd() {
  local name="$1"
  if ! command -v "$name" >/dev/null 2>&1; then
    echo "[ERROR] Required dependency missing: $name"
    echo "[ACTION] Install $name and rerun scripts/demo/run.sh"
    exit 1
  fi
}

require_cmd node
require_cmd jq
require_cmd curl

if [[ -z "${SECRET}" ]]; then
  echo "[ERROR] QZ_LOCAL_SIGNING_SECRET is not set."
  echo "[ACTION] Add QZ_LOCAL_SIGNING_SECRET in .env."
  exit 1
fi

if [[ -z "${ADMIN_KEY}" ]]; then
  echo "[ERROR] QZ_ADMIN_API_KEY is not set."
  echo "[ACTION] Add QZ_ADMIN_API_KEY in .env."
  exit 1
fi

wait_for_api() {
  local attempts=0
  until curl -fsS "$BASE_URL/api/policies" >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 60 ]]; then
      echo "[ERROR] Middleware API not ready at $BASE_URL/api/policies"
      echo "[ACTION] Run: docker compose ps && docker compose logs --tail=150 quantzen-middleware api-gateway"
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
    echo "[ERROR] Non-JSON response from API:"
    echo "$response"
    exit 1
  fi
}

set_strict_mode() {
  local enabled="$1"
  local current policy_payload
  local attempts=0

  until current="$(curl -fsS "$BASE_URL/api/policies" 2>/dev/null)"; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 20 ]]; then
      echo "[ERROR] Unable to read policy config from gateway after retries."
      echo "[ACTION] Verify middleware is healthy and reachable via /api/policies."
      exit 1
    fi
    sleep 1
  done

  policy_payload="$(echo "$current" | jq ".signature_required_for_all_transactions = ${enabled}")"
  attempts=0
  until curl -fsS -X PUT "$BASE_URL/api/policies" \
      -H "content-type: application/json" \
      -H "x-qz-admin-key: $ADMIN_KEY" \
      -d "$policy_payload"; do
    attempts=$((attempts + 1))
    if [[ $attempts -gt 20 ]]; then
      echo "[ERROR] Failed to update strict policy mode after retries."
      echo "[ACTION] Confirm QZ_ADMIN_API_KEY in .env matches middleware runtime value and retry."
      exit 1
    fi
    sleep 1
  done
}

configure_demo_services() {
  local services_json payment_id netbanking_id

  services_json="$(curl -fsS "$BASE_URL/api/services?environment=local")"
  payment_id="$(echo "$services_json" | jq -r '.services[] | select(.route_prefix=="/api/payment") | .service_id' | head -n1)"
  netbanking_id="$(echo "$services_json" | jq -r '.services[] | select(.route_prefix=="/api/netbanking/transfer") | .service_id' | head -n1)"

  if [[ -z "$payment_id" || -z "$netbanking_id" ]]; then
    echo "[ERROR] Required local services are missing from registry."
    echo "[ACTION] Add service entries for /api/payment and /api/netbanking/transfer, then rerun."
    exit 1
  fi

  curl -fsS -X PUT "$BASE_URL/api/services/$payment_id" \
    -H "content-type: application/json" \
    -d '{"allowed_algorithms":["hmac-sha256","rsa","hybrid","ml-dsa"],"pqc_required":false,"enforcement_mode":"enforce","hybrid_required_components":["hmac-sha256","rsa"]}' >/dev/null

  curl -fsS -X PUT "$BASE_URL/api/services/$netbanking_id" \
    -H "content-type: application/json" \
    -d '{"allowed_algorithms":["hmac-sha256","rsa","hybrid","ml-dsa"],"pqc_required":true,"enforcement_mode":"enforce","hybrid_required_components":["hmac-sha256","ml-dsa"]}' >/dev/null
}

sign_payload() {
  local profile="$1"
  local alg="$2"
  local payload="$3"

  if command -v docker >/dev/null 2>&1 && docker compose ps --status running quantzen-middleware >/dev/null 2>&1; then
    docker compose exec -T -w /app/apps/quantzen-middleware quantzen-middleware node - "$profile" "$alg" "$payload" <<'NODE'
const { createHmac, createSign } = require("node:crypto");
const fs = require("node:fs");

const [profile, alg, payloadJson] = process.argv.slice(2);
const payload = JSON.parse(payloadJson);
const secret = process.env.QZ_LOCAL_SIGNING_SECRET;
const privateKeyPath = process.env.QZ_RSA_PRIVATE_KEY_PATH || "/app/config/keys/rsa-private.pem";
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
  const signer = createSign("sha256");
  signer.update(text);
  signer.end();
  return signer.sign(fs.readFileSync(privateKeyPath, "utf8")).toString("base64url");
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
    const mldsa = await signMlDsa(canonical);
    process.stdout.write(`hmac=${signHmac(canonical)};ml-dsa=${mldsa}`);
    return;
  }

  throw new Error(`unsupported_algorithm:${alg}`);
}

main().catch((error) => {
  console.error(`[ERROR] container signer failed: ${error instanceof Error ? error.message : "unknown_error"}`);
  process.exit(4);
});
NODE
    return 0
  fi

  if [[ "$alg" == "ml-dsa" ]]; then
    echo "[ERROR] ML-DSA signing requires the running middleware container context."
    echo "[ACTION] Start docker compose and rerun demo so signing can run in quantzen-middleware."
    exit 1
  fi

  if [[ "$alg" == "rsa" || "$alg" == "hybrid" ]]; then
    if [[ ! -r "$RSA_PRIVATE_KEY_PATH" ]]; then
      echo "[ERROR] RSA private key is not readable at $RSA_PRIVATE_KEY_PATH"
      echo "[ACTION] Start docker compose and rerun so the script can sign inside the middleware container, or fix host file permissions."
      exit 1
    fi
  fi

  node - "$profile" "$alg" "$payload" "$SECRET" "$RSA_PRIVATE_KEY_PATH" <<'NODE'
const { createHmac, createSign } = require("node:crypto");
const fs = require("node:fs");

const [profile, alg, payloadJson, secret, rsaPrivatePath] = process.argv.slice(2);
const payload = JSON.parse(payloadJson);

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

const canonical = profile === "netbanking-transfer-v1" ? canonicalNetbanking(payload) : canonicalPayment(payload);

function signHmac(text) {
  return createHmac("sha256", secret).update(text).digest("base64url");
}

function signRsa(text) {
  if (!fs.existsSync(rsaPrivatePath)) {
    console.error(`[ERROR] RSA private key not found at ${rsaPrivatePath}`);
    console.error("[ACTION] Start middleware once to auto-generate local RSA dev keys, then rerun demo.");
    process.exit(2);
  }
  const signer = createSign("sha256");
  signer.update(text);
  signer.end();
  return signer.sign(fs.readFileSync(rsaPrivatePath, "utf8")).toString("base64url");
}

if (alg === "hmac-sha256") {
  process.stdout.write(signHmac(canonical));
  process.exit(0);
}
if (alg === "rsa") {
  process.stdout.write(signRsa(canonical));
  process.exit(0);
}
if (alg === "hybrid") {
  process.stdout.write(`hmac=${signHmac(canonical)};rsa=${signRsa(canonical)}`);
  process.exit(0);
}

console.error(`[ERROR] Unsupported algorithm for demo signer: ${alg}`);
process.exit(3);
NODE
}

post_request() {
  local route="$1"
  local payload="$2"
  local signature="${3:-}"
  local timestamp="${4:-}"
  local nonce="${5:-}"
  local alg="${6:-}"

  local args=(-sS -X POST "$BASE_URL$route" -H "content-type: application/json" -d "$payload")
  [[ -n "$signature" ]] && args+=(-H "x-qz-signature: $signature")
  [[ -n "$timestamp" ]] && args+=(-H "x-qz-timestamp: $timestamp")
  [[ -n "$nonce" ]] && args+=(-H "x-qz-nonce: $nonce")
  [[ -n "$alg" ]] && args+=(-H "x-qz-alg: $alg")

  curl "${args[@]}"
}

wait_for_api

PAY_TS="$(date +%s%3N)"
PAY_NONCE="demo-pay-$PAY_TS"
PAY_BODY='{"amount":1200,"beneficiary":"alice","account":"ACC-009","user_id":"CUS-DEMO-01","session_id":"SESS-DEMO-01","device_id":"DEV-DEMO-01","channel":"netbanking"}'
PAY_SIGN_BODY="{\"amount\":1200,\"beneficiary\":\"alice\",\"account\":\"ACC-009\",\"user_id\":\"CUS-DEMO-01\",\"session_id\":\"SESS-DEMO-01\",\"device_id\":\"DEV-DEMO-01\",\"channel\":\"netbanking\",\"timestamp\":$PAY_TS,\"nonce\":\"$PAY_NONCE\"}"
PAY_SIG="$(sign_payload "payment-v1" "hmac-sha256" "$PAY_SIGN_BODY")"

NB_TS="$(date +%s%3N)"
NB_NONCE="demo-nb-$NB_TS"
NB_BODY=$(jq -nc --argjson ts "$NB_TS" --arg nonce "$NB_NONCE" '{
  amount: 4300,
  currency: "INR",
  payer_account: "PAYER-001",
  payee_account: "PAYEE-889",
  beneficiary_id: "BEN-431",
  channel: "netbanking",
  transaction_type: "transfer",
  customer_id: "CUS-12",
  session_id: "SESS-700",
  user_id: "CUS-12",
  device_id: "DEV-DEMO-02",
  timestamp: $ts,
  nonce: $nonce
}')
NB_SIG_HMAC="$(sign_payload "netbanking-transfer-v1" "hmac-sha256" "$NB_BODY")"
NB_SIG_MLDSA="$(sign_payload "netbanking-transfer-v1" "ml-dsa" "$NB_BODY")"
NB_SIG_HYBRID="$(sign_payload "netbanking-transfer-v1" "hybrid" "$NB_BODY")"

echo
echo "0) Enable strict mode"
RESP="$(set_strict_mode true)"
print_response "$RESP"
configure_demo_services

echo
echo "1) Valid generic payment (hmac)"
RESP="$(post_request "/api/payment" "$PAY_BODY" "$PAY_SIG" "$PAY_TS" "$PAY_NONCE" "hmac-sha256")"
print_response "$RESP"

echo
echo "2) Valid netbanking transfer (ml-dsa, PQC enforced)"
RESP="$(post_request "/api/netbanking/transfer" "$NB_BODY" "$NB_SIG_MLDSA" "$NB_TS" "$NB_NONCE" "ml-dsa")"
print_response "$RESP"

echo
echo "3) Classical netbanking transfer (hmac) should fail due to PQC requirement"
NB_CLASSICAL_TS="$((NB_TS + 1))"
NB_CLASSICAL_NONCE="demo-nb-classical-$NB_CLASSICAL_TS"
NB_CLASSICAL_BODY="$(echo "$NB_BODY" | jq ".timestamp=$NB_CLASSICAL_TS | .nonce=\"$NB_CLASSICAL_NONCE\"")"
NB_CLASSICAL_SIG="$(sign_payload "netbanking-transfer-v1" "hmac-sha256" "$NB_CLASSICAL_BODY")"
RESP="$(post_request "/api/netbanking/transfer" "$NB_CLASSICAL_BODY" "$NB_CLASSICAL_SIG" "$NB_CLASSICAL_TS" "$NB_CLASSICAL_NONCE" "hmac-sha256")"
print_response "$RESP"

echo
echo "4) Valid netbanking transfer (hybrid hmac+ml-dsa)"
NB_HY_TS="$((NB_TS + 2))"
NB_HY_NONCE="demo-nb-hybrid-$NB_HY_TS"
NB_HY_BODY="$(echo "$NB_BODY" | jq ".timestamp=$NB_HY_TS | .nonce=\"$NB_HY_NONCE\"")"
NB_HY_SIG="$(sign_payload "netbanking-transfer-v1" "hybrid" "$NB_HY_BODY")"
RESP="$(post_request "/api/netbanking/transfer" "$NB_HY_BODY" "$NB_HY_SIG" "$NB_HY_TS" "$NB_HY_NONCE" "hybrid")"
print_response "$RESP"

echo
echo "5) Tampered transfer (signature from original, body changed)"
TAMPER_TS="$((NB_TS + 30))"
TAMPER_NONCE="demo-nb-tamper-$TAMPER_TS"
TAMPER_ORIGINAL="$(echo "$NB_BODY" | jq ".timestamp=$TAMPER_TS | .nonce=\"$TAMPER_NONCE\"")"
TAMPER_SIG="$(sign_payload "netbanking-transfer-v1" "ml-dsa" "$TAMPER_ORIGINAL")"
TAMPER_BODY="$(echo "$TAMPER_ORIGINAL" | jq '.payee_account="ATTACKER-001"')"
RESP="$(post_request "/api/netbanking/transfer" "$TAMPER_BODY" "$TAMPER_SIG" "$TAMPER_TS" "$TAMPER_NONCE" "ml-dsa")"
print_response "$RESP"

echo
echo "6) Replay transfer (same nonce/timestamp/signature)"
RESP="$(post_request "/api/netbanking/transfer" "$NB_BODY" "$NB_SIG_MLDSA" "$NB_TS" "$NB_NONCE" "ml-dsa")"
print_response "$RESP"

echo
echo "7) Strict mode unsigned transfer"
RESP="$(post_request "/api/netbanking/transfer" "$NB_BODY")"
print_response "$RESP"

echo
echo "8) Wrong algorithm case"
RESP="$(post_request "/api/netbanking/transfer" "$NB_BODY" "$NB_SIG_MLDSA" "$NB_TS" "$NB_NONCE" "unknown-alg")"
print_response "$RESP"

echo
echo "9) Service misconfiguration case (disallow hmac on payment service)"
PAYMENT_SERVICE_ID="$(curl -fsS "$BASE_URL/api/services?environment=local" | jq -r '.services[] | select(.route_prefix=="/api/payment") | .service_id' | head -n1)"
if [[ -n "${PAYMENT_SERVICE_ID}" ]]; then
  curl -fsS -X PUT "$BASE_URL/api/services/$PAYMENT_SERVICE_ID" \
    -H "content-type: application/json" \
    -d '{"allowed_algorithms":["rsa"],"enforcement_mode":"enforce"}' >/dev/null
  MIS_TS="$((PAY_TS + 10))"
  MIS_NONCE="demo-pay-mis-$MIS_TS"
  MIS_SIGN_BODY="{\"amount\":1200,\"beneficiary\":\"alice\",\"account\":\"ACC-009\",\"timestamp\":$MIS_TS,\"nonce\":\"$MIS_NONCE\"}"
  MIS_SIG="$(sign_payload "payment-v1" "hmac-sha256" "$MIS_SIGN_BODY")"
  RESP="$(post_request "/api/payment" "$PAY_BODY" "$MIS_SIG" "$MIS_TS" "$MIS_NONCE" "hmac-sha256")"
  print_response "$RESP"
else
  echo '{"error":"service_lookup_failed","reason":"payment-service not found"}' | jq .
fi

echo
echo "10) Audit stats"
curl -fsS "$BASE_URL/api/audit/logs" | jq '.stats'

echo
echo "11) Extended audit report"
curl -fsS "$BASE_URL/api/audit/report" | jq
