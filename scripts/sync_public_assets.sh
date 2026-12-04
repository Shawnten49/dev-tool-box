#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_DIR="$PROJECT_DIR/public/static"

mkdir -p "$TARGET_DIR"
rsync -a --delete --exclude='.DS_Store' "$PROJECT_DIR/static/" "$TARGET_DIR/"

echo "Static assets synced to public/static."
