#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

REQUIRED_NODE="$(cat .nvmrc 2>/dev/null || true)"
REQUIRED_PNPM="9.15.4"

if [[ -z "$REQUIRED_NODE" ]]; then
  echo "[ERROR] .nvmrc not found or empty"
  exit 1
fi

if ! command -v nvm >/dev/null 2>&1; then
  if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    source "$HOME/.nvm/nvm.sh"
  fi
fi

if ! command -v nvm >/dev/null 2>&1; then
  echo "[ERROR] nvm is required but not found."
  echo "[ACTION] Install nvm, then re-run this script."
  exit 1
fi

echo "[INFO] Using Node $REQUIRED_NODE via nvm"
nvm install "$REQUIRED_NODE"
nvm use "$REQUIRED_NODE"

if ! command -v corepack >/dev/null 2>&1; then
  echo "[ERROR] corepack not found in current Node runtime."
  exit 1
fi

echo "[INFO] Enabling corepack and pinning pnpm@$REQUIRED_PNPM"
corepack enable
corepack prepare "pnpm@$REQUIRED_PNPM" --activate

if [[ ! -f .env && -f .env.example ]]; then
  cp .env.example .env
  echo "[INFO] Created .env from .env.example"
fi

echo "[INFO] Installing dependencies"
pnpm install --frozen-lockfile

echo "[DONE] Environment aligned"
echo "       node: $(node -v)"
echo "       pnpm: $(pnpm -v)"
