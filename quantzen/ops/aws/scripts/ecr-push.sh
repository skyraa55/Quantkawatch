#!/usr/bin/env bash
set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT_ID="${ACCOUNT_ID:-$(aws sts get-caller-identity --query Account --output text)}"
TAG="${TAG:-$(date +%Y%m%d-%H%M%S)}"
MIDDLEWARE_REPO="${MIDDLEWARE_REPO:-quantzen-middleware}"
PAYMENT_REPO="${PAYMENT_REPO:-quantzen-payment-service}"

MIDDLEWARE_URI="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/${MIDDLEWARE_REPO}:${TAG}"
PAYMENT_URI="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/${PAYMENT_REPO}:${TAG}"

ensure_repo() {
  local repo_name="$1"
  aws ecr describe-repositories --repository-names "${repo_name}" --region "${AWS_REGION}" >/dev/null 2>&1 || \
    aws ecr create-repository --repository-name "${repo_name}" --image-scanning-configuration scanOnPush=true --region "${AWS_REGION}" >/dev/null
}

ensure_repo "${MIDDLEWARE_REPO}"
ensure_repo "${PAYMENT_REPO}"

aws ecr get-login-password --region "${AWS_REGION}" | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

docker build -f apps/quantzen-middleware/Dockerfile -t "${MIDDLEWARE_URI}" .
docker build -f apps/payment-service/Dockerfile -t "${PAYMENT_URI}" .

docker push "${MIDDLEWARE_URI}"
docker push "${PAYMENT_URI}"

echo "Pushed images:"
echo "MIDDLEWARE_IMAGE=${MIDDLEWARE_URI}"
echo "PAYMENT_SERVICE_IMAGE=${PAYMENT_URI}"
