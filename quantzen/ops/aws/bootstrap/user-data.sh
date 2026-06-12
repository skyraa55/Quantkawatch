#!/usr/bin/env bash
set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-south-1}"
APP_DIR="${APP_DIR:-/opt/quantzen/app}"
RUNTIME_DIR="${RUNTIME_DIR:-/opt/quantzen}"
ENV_FILE="${ENV_FILE:-/opt/quantzen/.env.production}"
ENV_SSM_PARAMETER="${ENV_SSM_PARAMETER:-/quantzen/prod/env_file}"
CONFIG_S3_URI="${CONFIG_S3_URI:-}"

log() {
  echo "[quantzen-bootstrap] $1"
}

install_packages() {
  if command -v dnf >/dev/null 2>&1; then
    dnf update -y
    dnf install -y docker jq awscli amazon-cloudwatch-agent
  elif command -v yum >/dev/null 2>&1; then
    yum update -y
    amazon-linux-extras install docker -y || true
    yum install -y docker jq awscli amazon-cloudwatch-agent
  elif command -v apt-get >/dev/null 2>&1; then
    apt-get update -y
    DEBIAN_FRONTEND=noninteractive apt-get install -y docker.io docker-compose-plugin jq awscli
  else
    log "Unsupported OS package manager"
    exit 1
  fi
}

start_docker() {
  systemctl daemon-reload
  systemctl enable docker
  systemctl start docker
}

prepare_app_files() {
  mkdir -p "${APP_DIR}" "${RUNTIME_DIR}" "${RUNTIME_DIR}/config"

  if [[ ! -f "${APP_DIR}/docker-compose.prod.yml" ]]; then
    log "Missing ${APP_DIR}/docker-compose.prod.yml. Bake deployment manifests into the AMI before launch."
    exit 1
  fi

  aws ssm get-parameter \
    --name "${ENV_SSM_PARAMETER}" \
    --with-decryption \
    --region "${AWS_REGION}" \
    --query 'Parameter.Value' \
    --output text > "${ENV_FILE}"

  chmod 600 "${ENV_FILE}"

  if [[ -n "${CONFIG_S3_URI}" ]]; then
    aws s3 cp "${CONFIG_S3_URI}" "${RUNTIME_DIR}/config" --recursive --region "${AWS_REGION}"
    find "${RUNTIME_DIR}/config" -type f -name '*.pem' -exec chmod 600 {} \;
  fi
}

login_ecr() {
  local middleware_image
  middleware_image=$(grep '^MIDDLEWARE_IMAGE=' "${ENV_FILE}" | head -n1 | cut -d'=' -f2- || true)
  if [[ -z "${middleware_image}" ]]; then
    log "MIDDLEWARE_IMAGE missing in ${ENV_FILE}; skipping ECR login"
    return
  fi

  local registry
  registry=$(echo "${middleware_image}" | awk -F/ '{print $1}')
  aws ecr get-login-password --region "${AWS_REGION}" | docker login --username AWS --password-stdin "${registry}"
}

run_compose() {
  docker compose --env-file "${ENV_FILE}" -f "${APP_DIR}/docker-compose.prod.yml" pull
  docker compose --env-file "${ENV_FILE}" -f "${APP_DIR}/docker-compose.prod.yml" up -d
}

install_systemd_unit() {
  if [[ -f "${APP_DIR}/ops/aws/systemd/quantzen-compose.service" ]]; then
    cp "${APP_DIR}/ops/aws/systemd/quantzen-compose.service" /etc/systemd/system/quantzen-compose.service
    sed -i "s|__APP_DIR__|${APP_DIR}|g" /etc/systemd/system/quantzen-compose.service
    sed -i "s|__ENV_FILE__|${ENV_FILE}|g" /etc/systemd/system/quantzen-compose.service
    systemctl daemon-reload
    systemctl enable quantzen-compose.service
    systemctl restart quantzen-compose.service
  fi
}

main() {
  install_packages
  start_docker
  prepare_app_files
  login_ecr
  run_compose
  install_systemd_unit
  log "Bootstrap complete"
}

main
