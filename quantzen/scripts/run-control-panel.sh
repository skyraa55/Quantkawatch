#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[INFO] Legacy control panel UI has been removed."
echo "[ACTION] Running new control panel launcher instead..."

exec ./scripts/run-control-panel-next.sh "$@"
