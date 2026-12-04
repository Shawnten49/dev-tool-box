#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKER_DIR="$PROJECT_DIR/.worker-bundle"

sh "$PROJECT_DIR/scripts/sync_public_assets.sh"

mkdir -p "$WORKER_DIR"
rsync -a --delete \
  "$PROJECT_DIR/main.py" \
  "$PROJECT_DIR/core" \
  "$PROJECT_DIR/routers" \
  "$PROJECT_DIR/templates" \
  "$WORKER_DIR/"

echo "Worker sources prepared in .worker-bundle."
